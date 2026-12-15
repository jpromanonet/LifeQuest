<?php
/** @var list<array> $board */
/** @var list<array> $visibleDays */
/** @var array $stats */
/** @var DateTimeImmutable $monday */
/** @var DateTimeImmutable $sunday */
/** @var string $prevMonday */
/** @var string $nextMonday */
/** @var string $weekParam */
/** @var string $dayFilter */
/** @var string $todayDate */
/** @var bool $isCurrentWeek */

$weekRange = $monday->format('d/m') . ' – ' . $sunday->format('d/m/Y');
$visibleDays = $visibleDays ?? $board;
$dayFilter = $dayFilter ?? 'all';
$weekParam = $weekParam ?? $monday->format('Y-m-d');
$todayDate = $todayDate ?? now_local()->format('Y-m-d');

$weekUrl = static function (string $week, string $day = 'all') use ($weekParam): string {
    $params = ['week' => $week];
    if ($day !== '' && $day !== 'all') {
        $params['day'] = $day;
    } elseif ($day === 'all') {
        $params['day'] = 'all';
    }
    return url('/weekly?' . http_build_query($params));
};
?>
<section class="page-header with-actions">
    <div>
        <h1>Plan semanal</h1>
        <p class="muted">Tareas de lunes a domingo · <?= e($weekRange) ?></p>
    </div>
    <div class="btn-row year-nav-week">
        <a class="btn btn-ghost btn-sm" href="<?= e($weekUrl($prevMonday, $dayFilter === 'all' ? 'all' : $dayFilter)) ?>">← Semana anterior</a>
        <?php if (!$isCurrentWeek): ?>
            <a class="btn btn-ghost btn-sm" href="<?= e(url('/weekly')) ?>">Semana actual</a>
        <?php endif; ?>
        <a class="btn btn-ghost btn-sm" href="<?= e($weekUrl($nextMonday, $dayFilter === 'all' ? 'all' : $dayFilter)) ?>">Semana siguiente →</a>
    </div>
</section>

<section class="kpi-grid kpi-grid-4 weekly-kpi">
    <article class="card kpi-card kpi-card--mint">
        <div class="kpi-label">Cumplimiento semanal</div>
        <div class="kpi-value"><?= e(number_format((float) $stats['week_percent'], 0)) ?>%</div>
        <div class="progress kpi-bar"><span style="width:<?= e((string) min(100, (float) $stats['week_percent'])) ?>%"></span></div>
        <div class="muted small"><?= (int) $stats['week_done'] ?> / <?= (int) $stats['week_total'] ?> tareas</div>
    </article>
    <article class="card kpi-card kpi-card--primary">
        <div class="kpi-label">Días con carga 100%</div>
        <div class="kpi-value"><?= (int) $stats['days_complete'] ?>/<?= max(1, (int) $stats['days_planned']) ?></div>
        <div class="muted small">Sin tareas también cuenta como completo</div>
    </article>
    <article class="card kpi-card kpi-card--lavender">
        <div class="kpi-label">Hoy</div>
        <div class="kpi-value"><?= (int) $stats['today_done'] ?>/<?= (int) $stats['today_total'] ?></div>
        <div class="progress kpi-bar"><span style="width:<?= e((string) min(100, (float) $stats['today_percent'])) ?>%"></span></div>
        <?php
        $todayHoursLabel = format_hours_progress(
            (int) ($stats['today_minutes_done'] ?? 0),
            (int) ($stats['today_minutes_total'] ?? 0)
        );
        ?>
        <div class="muted small" data-today-hours><?= e($todayHoursLabel !== '' ? $todayHoursLabel : number_format((float) $stats['today_percent'], 0) . '% del día') ?></div>
    </article>
    <article class="card kpi-card kpi-card--peach">
        <div class="kpi-label">Horas de la semana</div>
        <?php
        $weekHoursShort = format_hours_short(
            (int) ($stats['week_minutes_done'] ?? 0),
            (int) ($stats['week_minutes_total'] ?? 0)
        );
        $weekHoursLabel = format_hours_progress(
            (int) ($stats['week_minutes_done'] ?? 0),
            (int) ($stats['week_minutes_total'] ?? 0)
        );
        $weekHoursPct = (int) ($stats['week_minutes_total'] ?? 0) > 0
            ? min(100, round(((int) $stats['week_minutes_done'] / (int) $stats['week_minutes_total']) * 100))
            : 0;
        ?>
        <div class="kpi-value" data-week-hours-short><?= e($weekHoursShort !== '' ? $weekHoursShort : '0 h') ?></div>
        <div class="progress kpi-bar"><span data-week-hours-bar style="width:<?= e((string) $weekHoursPct) ?>%"></span></div>
        <div class="muted small" data-week-hours><?= e($weekHoursLabel !== '' ? $weekHoursLabel : 'Sin tiempo estimado') ?></div>
    </article>
</section>

<nav class="weekly-day-filter" aria-label="Filtrar por día">
    <a
        class="weekly-day-chip<?= $dayFilter === 'all' ? ' is-active' : '' ?>"
        href="<?= e($weekUrl($weekParam, 'all')) ?>"
    >Toda la semana</a>
    <?php foreach ($board as $day):
        $date = (string) $day['date'];
        $isActive = $dayFilter === $date;
        $isToday = !empty($day['is_today']);
        ?>
        <a
            class="weekly-day-chip<?= $isActive ? ' is-active' : '' ?><?= $isToday ? ' is-today-chip' : '' ?>"
            href="<?= e($weekUrl($weekParam, $date)) ?>"
        >
            <?= e((string) $day['label']) ?>
            <?php if ($isToday): ?><span>Hoy</span><?php endif; ?>
        </a>
    <?php endforeach; ?>
</nav>

<section class="weekly-board weekly-board--stack">
    <?php foreach ($visibleDays as $day):
        $returnPath = '/weekly?' . http_build_query([
            'week' => $weekParam,
            'day' => $dayFilter,
        ]);
        ?>
        <article
            class="card weekly-day<?= !empty($day['is_today']) ? ' is-today' : '' ?><?= !empty($day['complete']) ? ' is-complete' : '' ?>"
            data-day-date="<?= e((string) $day['date']) ?>"
            <?= !empty($day['is_today']) ? 'id="weekly-day-today"' : '' ?>
        >
            <header class="weekly-day-head">
                <div>
                    <strong><?= e((string) $day['label']) ?> <?= e((string) $day['date_label']) ?></strong>
                    <?php if (!empty($day['is_today'])): ?>
                        <span class="weekly-today-pill">Hoy</span>
                    <?php endif; ?>
                    <?php
                    $dayHoursLabel = format_hours_progress(
                        (int) ($day['minutes_done'] ?? 0),
                        (int) ($day['minutes_total'] ?? 0)
                    );
                    ?>
                    <div class="weekly-day-hours" data-day-hours <?= $dayHoursLabel === '' ? 'hidden' : '' ?>><?= e($dayHoursLabel) ?></div>
                </div>
                <div class="weekly-day-meta">
                    <span class="muted small weekly-day-pct" data-day-pct><?= (int) $day['done'] ?>/<?= (int) $day['total'] ?></span>
                    <?php $dayHoursShort = format_hours_short((int) ($day['minutes_done'] ?? 0), (int) ($day['minutes_total'] ?? 0)); ?>
                    <span class="muted small weekly-day-hours-short" data-day-hours-short <?= $dayHoursShort === '' ? 'hidden' : '' ?>><?= e($dayHoursShort) ?></span>
                    <div class="weekly-day-actions">
                        <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            data-new-task
                            data-date="<?= e((string) $day['date']) ?>"
                        >+ Tarea</button>
                        <button
                            type="button"
                            class="btn btn-tag btn-sm"
                            data-open-tag-modal
                        >+ Etiqueta</button>
                    </div>
                </div>
            </header>

            <div class="weekly-day-banner" data-day-banner <?= empty($day['complete']) ? 'hidden' : '' ?>>
                Carga diaria 100% ejecutada
            </div>

            <?php
            $tasks = $day['tasks'];
            $taskTags = $taskTags ?? [];
            $dayDow = (int) ($day['dow'] ?? 0);
            $showDelete = true;
            include dirname(__DIR__) . '/partials/task_day_list.php';
            ?>
        </article>
    <?php endforeach; ?>
</section>

<script type="application/json" id="lq-week-titles"><?= json_encode(WeeklyPlanService::titleIndexFromBoard($board), JSON_UNESCAPED_UNICODE) ?></script>
<dialog class="modal" id="weeklyTaskModal">
    <form method="post" id="weeklyTaskForm" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="weeklyTaskRoute" value="/weekly">
        <input type="hidden" name="filter_day" value="<?= e($dayFilter) ?>">
        <input type="hidden" name="redirect" value="<?= e('/weekly?' . http_build_query(['week' => $weekParam, 'day' => $dayFilter])) ?>">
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
        <label class="field">
            <span>Día</span>
            <select name="task_date" id="weeklyTaskDate">
                <?php foreach ($board as $day): ?>
                    <option value="<?= e((string) $day['date']) ?>"><?= e($day['label'] . ' ' . $day['date_label']) ?></option>
                <?php endforeach; ?>
            </select>
        </label>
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
        <?php $currentDow = 0; include dirname(__DIR__) . '/partials/task_repeat_picker.php'; ?>
        <footer class="modal-foot">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary" id="weeklyTaskSubmit">Crear</button>
        </footer>
    </form>
</dialog>

<dialog class="modal" id="weeklyTagModal">
    <form method="post" id="weeklyTagForm" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="weeklyTagRoute" value="/weekly/tags">
        <input type="hidden" name="redirect" value="<?= e('/weekly?' . http_build_query(['week' => $weekParam, 'day' => $dayFilter])) ?>">
        <header class="modal-head">
            <h2 id="weeklyTagModalTitle">Nueva etiqueta</h2>
            <button type="button" class="icon-btn" data-close-modal aria-label="Cerrar">×</button>
        </header>
        <label class="field">
            <span>Nombre</span>
            <input type="text" name="name" id="weeklyTagName" required maxlength="80" placeholder="Ej. Reuniones, Deep work">
        </label>
        <?php $selectedKind = 'work'; include dirname(__DIR__) . '/partials/task_kind_field.php'; ?>
        <fieldset class="field tag-color-picker">
            <legend>Color</legend>
            <div class="tag-color-grid">
                <?php foreach (ScheduleService::COLORS as $colorKey => $colorLabel): ?>
                    <label class="tag-color-option" data-color="<?= e($colorKey) ?>" title="<?= e($colorLabel) ?>">
                        <input type="radio" name="color" value="<?= e($colorKey) ?>"<?= $colorKey === 'lavender' ? ' checked' : '' ?>>
                        <span class="tag-color-swatch" aria-hidden="true"></span>
                        <span class="tag-color-name"><?= e($colorLabel) ?></span>
                    </label>
                <?php endforeach; ?>
            </div>
        </fieldset>
        <?php $selectedTagDays = [1, 2, 3, 4, 5, 6, 7]; include dirname(__DIR__) . '/partials/task_tag_days_picker.php'; ?>
        <p class="muted small">La etiqueta aparece como corte visual dentro de Laborales o Personales en los días elegidos.</p>
        <footer class="modal-foot">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary" id="weeklyTagSubmit">Crear etiqueta</button>
        </footer>
    </form>
</dialog>

<?php if (!empty($taskTags)): ?>
<section class="card weekly-tags-manage">
    <h2 class="section-title">Etiquetas de corte</h2>
    <ul class="weekly-tags-list">
        <?php foreach ($taskTags as $tag):
            $color = WeeklyPlanService::normalizeTagColor($tag['color'] ?? 'lavender');
            $kindLabel = (($tag['task_kind'] ?? '') === 'work') ? 'Laborales' : 'Personales';
            $days = $tag['weekdays'] ?? [];
            $dayBits = [];
            foreach ($days as $d) {
                $dayBits[] = WeeklyPlanService::DAY_LABELS[(int) $d] ?? (string) $d;
            }
            ?>
            <li class="weekly-tags-item tag-tint" data-color="<?= e($color) ?>">
                <div>
                    <strong><?= e((string) $tag['name']) ?></strong>
                    <span class="muted small"><?= e($kindLabel) ?> · <?= e(implode(', ', $dayBits)) ?></span>
                </div>
                <div class="weekly-tags-item-actions">
                    <button
                        type="button"
                        class="btn btn-ghost btn-sm"
                        data-edit-tag
                        data-id="<?= (int) $tag['id'] ?>"
                        data-name="<?= e((string) $tag['name']) ?>"
                        data-kind="<?= e((string) ($tag['task_kind'] ?? 'personal')) ?>"
                        data-color="<?= e($color) ?>"
                        data-days="<?= e(implode(',', array_map('intval', $days))) ?>"
                    >Editar</button>
                    <form method="post" action="<?= e(form_action()) ?>" data-lq-save onsubmit="return confirm('¿Eliminar esta etiqueta? Las tareas quedan sin etiqueta.');">
                        <?= csrf_field() ?>
                        <?= route_field('/weekly/tags/' . (int) $tag['id'] . '/delete') ?>
                        <input type="hidden" name="redirect" value="<?= e('/weekly?' . http_build_query(['week' => $weekParam, 'day' => $dayFilter])) ?>">
                        <button type="submit" class="btn btn-danger btn-sm">Eliminar</button>
                    </form>
                </div>
            </li>
        <?php endforeach; ?>
    </ul>
</section>
<?php endif; ?>

<script type="application/json" id="lq-task-tags"><?= json_encode($taskTags ?? [], JSON_UNESCAPED_UNICODE) ?></script>
<script>
(function () {
  var today = document.getElementById('weekly-day-today');
  if (today && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.setTimeout(function () {
      today.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 80);
  }
})();
</script>
