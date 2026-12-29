import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { Outlet, Position } from '../../org/org.models';
import { OrgService } from '../../org/org.service';
import { Assignment, CHANGE_REASONS, ChangeReason, today, UserAccess } from '../access.models';
import { AccessService } from '../access.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * The "Outlet and position" card of /admin/users/:id: the employee's current
 * and planned jobs (several positions at several outlets, one main job), a
 * form to add or change a job (a new main job replaces the current one from
 * its start date, after a confirm), a form to end a job, and the job
 * history. Changes end rows instead of overwriting them.
 */
@Component({
  selector: 'app-user-jobs',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-jobs.html',
  styleUrl: './user-jobs.scss',
})
export class UserJobs implements OnInit {
  private readonly access = inject(AccessService);
  private readonly org = inject(OrgService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly user = input.required<UserAccess>();
  /** Emits the user after a job was added or ended. */
  readonly saved = output<UserAccess>();

  protected readonly reasons = CHANGE_REASONS;
  protected readonly jobs = computed(() => this.user().assignments);
  protected readonly history = computed(() => this.user().job_history);
  /** The main job a new main job would replace, if any. */
  protected readonly mainJob = computed(() => mainJobOf(this.user()));

  /** Active outlets and positions, the only ones that can be chosen. */
  private readonly allOutlets = signal<Outlet[] | null>(null);
  private readonly allPositions = signal<Position[] | null>(null);
  protected readonly outlets = computed(() => (this.allOutlets() ?? []).filter((o) => o.is_active));
  protected readonly positions = computed(() =>
    (this.allPositions() ?? []).filter((p) => p.is_active),
  );
  protected readonly loaded = computed(() => this.allOutlets() !== null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly addForm = this.fb.group({
    outlet_id: [null as number | null, Validators.required],
    position_id: [null as number | null, Validators.required],
    valid_from: [today(), Validators.required],
    is_primary: [true],
    change_reason: ['position_change' as ChangeReason, Validators.required],
    note: ['', Validators.maxLength(500)],
  });
  protected readonly adding = signal(false);
  protected readonly addStatus = signal<Status | null>(null);

  protected readonly endForm = this.fb.group({
    assignment_id: [null as number | null, Validators.required],
    valid_to: [today(), Validators.required],
  });
  protected readonly ending = signal(false);
  protected readonly endStatus = signal<Status | null>(null);

  constructor() {
    // Suggest "Additional job" for an extra job, and switch back for a main job.
    this.addForm.controls.is_primary.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((primary) => {
        const reason = this.addForm.controls.change_reason;
        if (!primary) {
          reason.setValue('additional');
        } else if (reason.value === 'additional') {
          reason.setValue(this.defaultReason(this.user()));
        }
      });
  }

  ngOnInit(): void {
    this.resetAdd(this.user());
    forkJoin({ outlets: this.org.outlets(), positions: this.org.positions() }).subscribe({
      next: ({ outlets, positions }) => {
        this.allOutlets.set(outlets);
        this.allPositions.set(positions);
      },
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected reasonLabel(code: string): string {
    return this.reasons.find((r) => r.code === code)?.label ?? code;
  }

  protected jobLabel(job: Assignment): string {
    return `${job.position_name} at ${job.outlet_name}`;
  }

  protected add(): void {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    const v = this.addForm.getRawValue();
    // A new main job ends the current one: make sure that is meant, not an extra job.
    const main = this.mainJob();
    if (v.is_primary && main && (main.valid_to === null || main.valid_to > v.valid_from)) {
      const effect =
        main.valid_from >= v.valid_from
          ? `${this.jobLabel(main)} is replaced`
          : `${this.jobLabel(main)} ends on ${v.valid_from}`;
      if (!confirm(`Make this the main job? ${effect}. Other jobs stay as they are.`)) {
        return;
      }
    }
    this.adding.set(true);
    this.addStatus.set(null);
    this.access
      .addAssignment(this.user().id, {
        outlet_id: v.outlet_id!,
        position_id: v.position_id!,
        valid_from: v.valid_from,
        is_primary: v.is_primary,
        change_reason: v.change_reason,
        note: v.note.trim(),
      })
      .subscribe({
        next: (updated) => {
          this.adding.set(false);
          this.resetAdd(updated);
          this.addStatus.set({ ok: true, text: 'Job saved.' });
          this.saved.emit(updated);
        },
        error: (err: unknown) => {
          this.adding.set(false);
          this.addStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected end(): void {
    const v = this.endForm.getRawValue();
    const job = this.jobs().find((j) => j.id === v.assignment_id);
    if (this.endForm.invalid || !job) {
      this.endForm.markAllAsTouched();
      return;
    }
    const question =
      v.valid_to === job.valid_from
        ? `Remove ${this.jobLabel(job)}? It starts on ${job.valid_from}, so ending it then removes it.`
        : `End ${this.jobLabel(job)}? From ${v.valid_to} the employee no longer has this job.`;
    if (!confirm(question)) {
      return;
    }
    this.ending.set(true);
    this.endStatus.set(null);
    this.access.endAssignment(this.user().id, job.id, v.valid_to).subscribe({
      next: (updated) => {
        this.ending.set(false);
        this.endForm.reset({ assignment_id: null, valid_to: today() });
        this.endStatus.set({ ok: true, text: 'Job ended.' });
        this.saved.emit(updated);
      },
      error: (err: unknown) => {
        this.ending.set(false);
        this.endStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  /**
   * Main job ticked only while the employee has none, so adding a second
   * job (e.g. Baker in Bandung next to Store Manager in Jakarta) can't end
   * the main job by accident.
   */
  private resetAdd(user: UserAccess): void {
    const primary = mainJobOf(user) === null;
    this.addForm.reset(
      {
        outlet_id: null,
        position_id: null,
        valid_from: today(),
        is_primary: primary,
        change_reason: primary ? this.defaultReason(user) : 'additional',
        note: '',
      },
      { emitEvent: false },
    );
  }

  /** "Hire" for someone without a job yet, otherwise "Position change". */
  private defaultReason(user: UserAccess): ChangeReason {
    return user.assignments.length === 0 ? 'hire' : 'position_change';
  }
}

/**
 * The user's main job that a new main job would replace: the open-ended
 * one, else the one ending last (an earlier main job keeps is_primary for
 * its own period).
 */
function mainJobOf(user: UserAccess): Assignment | null {
  const mains = user.assignments.filter((j) => j.is_primary);
  return mains.find((j) => j.valid_to === null) ?? mains.at(-1) ?? null;
}
