<?php
/** @var string $greeting */
/** @var string $firstName */
/** @var string $todayLabel */
/** @var list<array<string,mixed>> $todayHabits */
/** @var list<array<string,mixed>> $todayWorkHabits */
/** @var bool $vacationOn */
/** @var array $overview */
/** @var int $habitsDone */
/** @var int $habitsTotal */
/** @var array $weeklyChart */
/** @var array $yearProgress */
/** @var array $yearRingChart */
/** @var array $yearMonthsChart */
/** @var string $todayDate */
/** @var list<array> $todayTasks */
/** @var array $todayTaskStats */

$weekValues = $overview['weekly_progress'] ?? [];
$weekAvg = $weekValues !== [] ? round(array_sum($weekValues) / count($weekValues)) : 0;
$weekPct = $overview['weekly_progress'][(int) now_local()->format('N') - 1] ?? $weekAvg;
$yp = $yearProgress ?? [
    'year' => (int) now_local()->format('Y'),
    'percent' => 0,
    'days_elapsed' => 0,
    'days_remaining' => 0,
    'days_total' => 365,
    'weeks_elapsed' => 0,
    'weeks_remaining' => 0,
    'weeks_total' => 52,
];
$taskTotal = (int) ($todayTaskStats['total'] ?? count($todayTasks));
$taskDone = (int) ($todayTaskStats['done'] ?? 0);
$taskPct = (float) ($todayTaskStats['percent'] ?? 0);
$taskComplete = !empty($todayTaskStats['complete']);
$todayHoursLabel = format_hours_progress(
    (int) ($todayTaskStats['minutes_done'] ?? 0),
    (int) ($todayTaskStats['minutes_total'] ?? 0)
);
$weekHours = $weekHours ?? ['minutes_done' => 0, 'minutes_total' => 0];
$todayMinDone = (int) ($todayTaskStats['minutes_done'] ?? 0);
$todayMinTotal = (int) ($todayTaskStats['minutes_total'] ?? 0);
$weekMinDone = (int) ($weekHours['minutes_done'] ?? 0);
$weekMinTotal = (int) ($weekHours['minutes_total'] ?? 0);
$todayHoursPct = $todayMinTotal > 0 ? (int) min(100, round(($todayMinDone / $todayMinTotal) * 100)) : 0;
$weekHoursPct = $weekMinTotal > 0 ? (int) min(100, round(($weekMinDone / $weekMinTotal) * 100)) : 0;
$hasTodayHours = $todayMinTotal > 0;
$hasWeekHours = $weekMinTotal > 0;
$vacationOn = !empty($vacationOn);
$todayWorkHabits = $todayWorkHabits ?? [];
$workTags = $workTags ?? [];
?>
<section class="page-header with-actions">
    <div>
        <h1><?= e($greeting) ?>, <?= e($firstName) ?></h1>
        <p class="muted"><?= e($todayLabel) ?>.</p>
    </div>
    <form method="post" action="<?= e(form_action()) ?>" class="vacation-switch-form" data-lq-save>
        <?= csrf_field() ?>
        <?= route_field('/today/vacation') ?>
        <input type="hidden" name="on" value="<?= $vacationOn ? '0' : '1' ?>">
        <button
            type="submit"
            class="vacation-switch<?= $vacationOn ? ' is-on' : '' ?>"
            role="switch"
            aria-checked="<?= $vacationOn ? 'true' : 'false' ?>"
        >
            <span class="vacation-switch-icon" aria-hidden="true"><?= icon_svg('umbrella') ?></span>
            <span>Modo vacaciones</span>
            <span class="vacation-switch-track" aria-hidden="true"><span class="vacation-switch-thumb"></span></span>
        </button>
    </form>
</section>

<section class="kpi-grid">
    <article class="card kpi-card kpi-card--primary">
        <div class="kpi-label">Progreso semanal</div>
        <div class="kpi-value"><?= (int) $weekAvg ?>%</div>
        <div class="progress"><span style="width:<?= e((string) min(100, (float) $weekPct)) ?>%"></span></div>
    </article>
    <article class="card kpi-card kpi-card--yellow">
        <div class="kpi-label">Racha actual</div>
        <div class="kpi-value"><?= (int) $overview['current_streak_best'] ?> <span class="kpi-unit">días</span></div>
    </article>
    <article class="card kpi-card kpi-card--lavender">
        <div class="kpi-label">Objetivos activos</div>
        <div class="kpi-value"><?= (int) $overview['goals_active'] ?></div>
    </article>
    <article class="card kpi-card kpi-card--mint">
        <div class="kpi-label">Hábitos de hoy</div>
        <?php if ($vacationOn): ?>
            <div class="kpi-value kpi-value--vacation">Vacaciones</div>
            <div class="progress"><span style="width:100%"></span></div>
        <?php else: ?>
            <div class="kpi-value"><?= (int) $habitsDone ?>/<?= (int) $habitsTotal ?></div>
            <div class="progress"><span style="width:<?= $habitsTotal > 0 ? e((string) round(($habitsDone / $habitsTotal) * 100)) : '0' ?>%"></span></div>
        <?php endif; ?>
    </article>
</section>

<section class="today-layout">
    <article class="card today-panel today-panel--scroll">
        <div class="card-header">
            <h2>Hábitos de hoy</h2>
            <a class="text-link" href="<?= e(url('/habits')) ?>">Personales →</a>
        </div>
        <div class="today-panel-scroll">
            <?php if ($vacationOn): ?>
                <p class="vacation-lock-note">Modo vacaciones: los hábitos están bloqueados.</p>
            <?php endif; ?>
            <p class="today-habit-kicker">Personales</p>
            <ul class="habit-list<?= $vacationOn ? ' habits-locked' : '' ?>">
                <?php if ($todayHabits === []): ?>
                    <li class="empty-state">No hay hábitos programados para hoy.</li>
                <?php endif; ?>
                <?php foreach ($todayHabits as $habit):
                    $done = ($habit['log_status'] ?? null) === 'completed' || ($habit['log_status'] ?? null) === 'partial';
                    $num = (int) ($habit['display_number'] ?? 0);
                    $group = (int) ($habit['color_group'] ?? habit_color_group($num));
                    $isWater = ($habit['habit_key'] ?? '') === HabitService::KEY_WATER;
                    $isFruit = ($habit['habit_key'] ?? '') === HabitService::KEY_FRUIT;
                    $isQty = $isWater || $isFruit || ($habit['tracking_mode'] ?? '') === 'daily_qty';
                    $friend = $habit['suggested_friend'] ?? null;
                    $qtyDone = $isQty && ((float) ($habit['log_quantity'] ?? 0) + 0.0001 >= (float) ($habit['target_per_period'] ?? ($isFruit ? 3 : 2000)));
                    $rowDone = $isQty ? $qtyDone : $done;
                    ?>
                    <li class="habit-row<?= $rowDone ? ' is-done' : '' ?>" data-color-group="<?= $group ?>" data-habit-id="<?= (int) $habit['id'] ?>">
                        <span class="habit-num"><?= $num ?></span>
                        <span class="habit-name">
                            <?= e((string) $habit['name']) ?>
                            <?php if ($friend && ($habit['habit_key'] ?? '') === HabitService::KEY_TALK_FRIEND): ?>
                                <span class="habit-friend-hint">Hoy: <?= e((string) $friend['name']) ?></span>
                            <?php elseif (($habit['habit_key'] ?? '') === HabitService::KEY_TALK_FRIEND): ?>
                                <span class="habit-friend-hint muted"><a href="<?= e(url('/friends')) ?>">Cargá amigos/as</a></span>
                            <?php endif; ?>
                        </span>
                        <?php if ($isFruit):
                            $returnPath = '/today';
                            include dirname(__DIR__) . '/partials/habit_fruit.php';
                        elseif ($isWater || $isQty):
                            $returnPath = '/today';
                            include dirname(__DIR__) . '/partials/habit_water.php';
                        else: ?>
                        <form method="post" action="<?= e(url('/habits/log')) ?>" class="habit-toggle-form" data-habit-toggle>
                            <?= csrf_field() ?>
                            <input type="hidden" name="habit_id" value="<?= (int) $habit['id'] ?>">
                            <input type="hidden" name="date" value="<?= e($todayDate) ?>">
                            <input type="hidden" name="status" value="<?= $done ? 'missed' : 'completed' ?>">
                            <input type="hidden" name="redirect" value="/today">
                            <?php if ($friend): ?>
                                <input type="hidden" name="friend_id" value="<?= (int) $friend['id'] ?>">
                            <?php endif; ?>
                            <label class="check-toggle">
                                <input type="checkbox" <?= $done ? 'checked' : '' ?> <?= $vacationOn ? 'disabled' : '' ?> aria-label="Marcar <?= e((string) $habit['name']) ?>">
                                <span></span>
                            </label>
                        </form>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ul>
            <div class="today-work-habits">
                <div class="today-work-habits-head">
                    <p class="today-habit-kicker">Laborales</p>
                    <a class="text-link" href="<?= e(url('/habits-laborales')) ?>">Ver todos →</a>
                </div>
                <ul class="habit-list<?= $vacationOn ? ' habits-locked' : '' ?>">
                    <?php if ($todayWorkHabits === []): ?>
                        <li class="empty-state">No hay hábitos laborales.</li>
                    <?php endif; ?>
                    <?php
                    $workByTag = [];
                    $workPlain = [];
                    $workTagIds = [];
                    foreach ($workTags as $tag) {
                        $workTagIds[(int) $tag['id']] = $tag;
                    }
                    foreach ($todayWorkHabits as $habit) {
                        $tid = (int) ($habit['tag_id'] ?? 0);
                        if ($tid > 0 && isset($workTagIds[$tid])) {
                            $workByTag[$tid][] = $habit;
                        } else {
                            $workPlain[] = $habit;
                        }
                    }
                    $renderTodayWorkHabit = static function (array $habit) use ($todayDate, $vacationOn): void {
                        $done = ($habit['log_status'] ?? null) === 'completed' || ($habit['log_status'] ?? null) === 'partial';
                        $num = (int) ($habit['display_number'] ?? 0);
                        $group = (int) ($habit['color_group'] ?? habit_color_group($num));
                        ?>
                        <li class="habit-row<?= $done ? ' is-done' : '' ?>" data-color-group="<?= $group ?>" data-habit-id="<?= (int) $habit['id'] ?>">
                            <span class="habit-num"><?= $num ?></span>
                            <span class="habit-name"><?= e((string) $habit['name']) ?></span>
                            <form method="post" action="<?= e(url('/habits/log')) ?>" class="habit-toggle-form" data-habit-toggle>
                                <?= csrf_field() ?>
                                <input type="hidden" name="habit_id" value="<?= (int) $habit['id'] ?>">
                                <input type="hidden" name="date" value="<?= e($todayDate) ?>">
                                <input type="hidden" name="status" value="<?= $done ? 'missed' : 'completed' ?>">
                                <input type="hidden" name="redirect" value="/today">
                                <label class="check-toggle">
                                    <input type="checkbox" <?= $done ? 'checked' : '' ?> <?= $vacationOn ? 'disabled' : '' ?> aria-label="Marcar <?= e((string) $habit['name']) ?>">
                                    <span></span>
                                </label>
                            </form>
                        </li>
                        <?php
                    };
                    foreach ($workTags as $tag):
                        $tid = (int) $tag['id'];
                        $color = WeeklyPlanService::normalizeTagColor($tag['color'] ?? 'lavender');
                        ?>
                        <li class="task-tag-divider tag-tint" data-color="<?= e($color) ?>">
                            <span><?= e((string) $tag['name']) ?></span>
                        </li>
                        <?php foreach ($workByTag[$tid] ?? [] as $habit) {
                            $renderTodayWorkHabit($habit);
                        } ?>
                    <?php endforeach; ?>
                    <?php if ($workPlain !== [] && $workTags !== []): ?>
                        <li class="task-tag-divider task-tag-divider--plain"><span>Sin etiqueta</span></li>
                    <?php endif; ?>
                    <?php foreach ($workPlain as $habit) {
                        $renderTodayWorkHabit($habit);
                    } ?>
                </ul>
            </div>
        </div>
    </article>

    <article class="card weekly-today-card today-panel today-panel--scroll<?= $taskComplete ? ' is-complete' : '' ?>" data-day-date="<?= e($todayDate) ?>">
        <div class="card-header">
            <h2>Tareas del día</h2>
            <div class="btn-row">
                <button type="button" class="btn btn-primary btn-sm" data-new-task data-date="<?= e($todayDate) ?>">+ Nueva tarea</button>
                <a class="text-link" href="<?= e(url('/weekly')) ?>">Plan semanal →</a>
            </div>
        </div>
        <div class="weekly-day-banner" data-day-banner <?= $taskComplete ? '' : 'hidden' ?>>
            Carga diaria 100% ejecutada
        </div>
        <div class="today-hours-board">
            <div class="today-hours-head">
                <span class="today-hours-count" data-day-pct><?= $taskDone ?>/<?= $taskTotal ?></span>
                <span class="today-hours-date"><?= e($todayLabel) ?></span>
            </div>
            <div class="today-hours-grid" data-hours-grid <?= ($hasTodayHours || $hasWeekHours) ? '' : 'hidden' ?>>
                <div class="today-hours-card is-day" data-day-hours-card <?= $hasTodayHours ? '' : 'hidden' ?>>
                    <div class="today-hours-kicker">Hoy</div>
                    <div class="today-hours-value">
                        <strong data-hours-done><?= e(format_hours_from_minutes($todayMinDone)) ?></strong>
                        <span>de <span data-hours-total><?= e(format_hours_from_minutes($todayMinTotal)) ?></span> programadas</span>
                    </div>
                    <div class="progress today-hours-bar" aria-hidden="true">
                        <span data-hours-bar style="width:<?= e((string) $todayHoursPct) ?>%"></span>
                    </div>
                    <div class="today-hours-foot"><span data-hours-pct><?= (int) $todayHoursPct ?>%</span> trabajadas</div>
                    <span class="sr-only" data-day-hours><?= e($todayHoursLabel) ?></span>
                </div>
                <div class="today-hours-card is-week" data-week-hours-card <?= $hasWeekHours ? '' : 'hidden' ?>>
                    <div class="today-hours-kicker">Semana</div>
                    <div class="today-hours-value">
                        <strong data-hours-done><?= e(format_hours_from_minutes($weekMinDone)) ?></strong>
                        <span>de <span data-hours-total><?= e(format_hours_from_minutes($weekMinTotal)) ?></span> programadas</span>
                    </div>
                    <div class="progress today-hours-bar" aria-hidden="true">
                        <span data-hours-bar style="width:<?= e((string) $weekHoursPct) ?>%"></span>
                    </div>
                    <div class="today-hours-foot"><span data-hours-pct><?= (int) $weekHoursPct ?>%</span> trabajadas</div>
                    <span class="sr-only" data-week-hours-label><?= e(format_hours_progress($weekMinDone, $weekMinTotal)) ?></span>
                </div>
            </div>
        </div>
        <div class="today-panel-scroll">
            <?php
            $tasks = $todayTasks;
            $taskTags = $taskTags ?? [];
            $dayDow = (int) now_local()->format('N');
            $returnPath = '/today';
            $showDelete = false;
            $dayFilter = '';
            include dirname(__DIR__) . '/partials/task_day_list.php';
            ?>
        </div>
    </article>

    <article class="card year-progress-card today-panel today-panel--bottom">
        <div class="card-header">
            <h2>Progreso del año</h2>
            <span class="muted small"><?= (int) $yp['year'] ?></span>
        </div>
        <div class="year-progress">
            <div class="year-ring-wrap">
                <div class="chart-box chart-box--ring">
                    <canvas id="yearRing" aria-label="Porcentaje del año transcurrido"></canvas>
                </div>
                <div class="year-ring-center">
                    <strong><?= e(number_format((float) $yp['percent'], 0)) ?>%</strong>
                    <span>del año</span>
                </div>
            </div>
            <div class="year-progress-stats">
                <div class="year-stat">
                    <span class="year-stat-value"><?= (int) $yp['days_elapsed'] ?></span>
                    <span class="year-stat-label">días pasados</span>
                </div>
                <div class="year-stat">
                    <span class="year-stat-value"><?= (int) $yp['days_remaining'] ?></span>
                    <span class="year-stat-label">días restantes</span>
                </div>
                <div class="year-stat">
                    <span class="year-stat-value"><?= (int) $yp['weeks_elapsed'] ?></span>
                    <span class="year-stat-label">semanas pasadas</span>
                </div>
                <div class="year-stat">
                    <span class="year-stat-value"><?= (int) $yp['weeks_remaining'] ?></span>
                    <span class="year-stat-label">semanas restantes</span>
                </div>
            </div>
        </div>
        <div class="year-progress-bar-block">
            <div class="month-progress-head">
                <span class="muted small">Avance de <?= (int) $yp['year'] ?></span>
                <strong><?= (int) $yp['days_elapsed'] ?> / <?= (int) $yp['days_total'] ?> días</strong>
            </div>
            <div class="year-bar-track">
                <div class="progress year-bar"><span style="width:<?= e((string) min(100, (float) $yp['percent'])) ?>%"></span></div>
                <span
                    class="year-bar-now"
                    style="--now-pct:<?= e(number_format(min(100, max(0, (float) $yp['percent'])), 2, '.', '')) ?>%"
                    title="Hoy · <?= e(number_format((float) $yp['percent'], 0)) ?>% del año"
                    aria-hidden="true"
                ></span>
            </div>
        </div>
        <div class="year-months-block">
            <div class="month-progress-head">
                <span class="muted small">Objetivos por mes</span>
                <span class="muted small">% con el mes tildado</span>
            </div>
            <div class="chart-box chart-box--months">
                <canvas id="yearMonths" aria-label="Avance de objetivos por mes"></canvas>
            </div>
        </div>
        <script type="application/json" data-chart="yearRing"><?= json_encode($yearRingChart ?? [], JSON_UNESCAPED_UNICODE) ?></script>
        <script type="application/json" data-chart="yearMonths"><?= json_encode($yearMonthsChart ?? [], JSON_UNESCAPED_UNICODE) ?></script>
    </article>

    <article class="card today-panel today-panel--bottom">
        <div class="card-header">
            <h2>Tu semana de hábitos</h2>
            <span class="muted small">Por hábito · colores del día</span>
        </div>
        <div class="chart-box chart-box--week">
            <canvas id="weekChart" aria-label="Progreso semanal por hábito"></canvas>
        </div>
        <script type="application/json" data-chart="weekChart"><?= json_encode([
            'type' => 'bar',
            'data' => $weeklyChart,
            'options' => [
                'maintainAspectRatio' => false,
                'scales' => [
                    'x' => [
                        'stacked' => true,
                        'grid' => ['display' => false],
                    ],
                    'y' => [
                        'stacked' => true,
                        'beginAtZero' => true,
                        'max' => 100,
                    ],
                ],
                'plugins' => [
                    'legend' => [
                        'display' => true,
                        'position' => 'bottom',
                        'labels' => [
                            'boxWidth' => 10,
                            'boxHeight' => 10,
                            'padding' => 8,
                            'font' => ['size' => 11],
                        ],
                    ],
                ],
            ],
        ], JSON_UNESCAPED_UNICODE) ?></script>
    </article>
</section>

<script type="application/json" id="lq-week-titles"><?= json_encode($weekTitleIndex ?? [], JSON_UNESCAPED_UNICODE) ?></script>
<?php include dirname(__DIR__) . '/partials/milestone_block.php'; ?>
<dialog class="modal" id="weeklyTaskModal">
    <form method="post" id="weeklyTaskForm" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="weeklyTaskRoute" value="/weekly">
        <input type="hidden" name="redirect" value="/today">
        <input type="hidden" name="task_date" id="weeklyTaskDate" value="<?= e((string) $todayDate) ?>">
        <header class="modal-head">
            <h2 id="weeklyTaskModalTitle">Nueva tarea</h2>
            <button type="button" class="icon-btn" data-close-modal aria-label="Cerrar">×</button>
        </header>
        <label class="field">
            <span>Título</span>
            <input type="text" name="title" id="weeklyTaskTitle" required maxlength="255">
        </label>
        <?php $selectedKind = 'work'; include dirname(__DIR__) . '/partials/task_kind_field.php'; ?>
        <?php $selectedTagId = 0; $tagSelectId = 'weeklyTaskTag'; include dirname(__DIR__) . '/partials/task_tag_field.php'; ?>
        <div class="form-grid-2">
            <label class="field">
                <span>Inicio</span>
                <input type="time" name="start_time" id="weeklyTaskStart">
            </label>
            <label class="field">
                <span>Tiempo estimado (minutos)</span>
                <input type="number" name="estimated_minutes" id="weeklyTaskMinutes" min="1" max="1440" step="1" placeholder="Ej. 45">
            </label>
        </div>
        <label class="field">
            <span>Notas</span>
            <textarea name="notes" id="weeklyTaskNotes" rows="2"></textarea>
        </label>
        <?php $itemLinks = []; $linksFieldId = 'weeklyTaskLinks'; include dirname(__DIR__) . '/partials/item_links_field.php'; ?>
        <?php $currentDow = (int) now_local()->format('N'); include dirname(__DIR__) . '/partials/task_repeat_picker.php'; ?>
        <footer class="modal-foot">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary" id="weeklyTaskSubmit">Crear</button>
        </footer>
    </form>
</dialog>
