<?php
/** @var list<array> $habits */
/** @var list<array> $workTags */
/** @var array<int,string> $monthLabels */
/** @var int $habitYear */
/** @var string $todayDate */
/** @var bool $vacationLocked */

$monthLabels = $monthLabels ?? MonthProgress::MONTH_LABELS;
$habitYear = $habitYear ?? (int) date('Y');
$workTags = $workTags ?? [];
$vacationLocked = !empty($vacationLocked);
$habitReturnPath = '/habits-laborales';

$tagsById = [];
foreach ($workTags as $tag) {
    $tagsById[(int) $tag['id']] = $tag;
}

$byTag = [];
$ungrouped = [];
foreach ($habits as $habit) {
    $tid = (int) ($habit['tag_id'] ?? 0);
    if ($tid > 0 && isset($tagsById[$tid])) {
        $byTag[$tid][] = $habit;
    } else {
        $ungrouped[] = $habit;
    }
}

$renderHabitRow = static function (array $habit, int $index) use ($vacationLocked, $habitReturnPath, $todayDate, $habitYear): void {
    $num = $index;
    $group = habit_color_group($num);
    $mode = (string) ($habit['tracking_mode'] ?? 'daily');
    $done = ($habit['log_status'] ?? null) === 'completed' || ($habit['log_status'] ?? null) === 'partial';
    $monthChecks = $habit['month_checks'] ?? MonthProgress::emptyMap();
    $monthsCsv = [];
    for ($m = 1; $m <= 12; $m++) {
        if (!empty($monthChecks[$m])) {
            $monthsCsv[] = $m;
        }
    }
    ?>
    <li
        class="habit-row<?= $done ? ' is-done' : '' ?>"
        data-color-group="<?= $group ?>"
        data-habit-id="<?= (int) $habit['id'] ?>"
        data-tag-id="<?= (int) ($habit['tag_id'] ?? 0) ?>"
        data-edit-habit
        data-id="<?= (int) $habit['id'] ?>"
        data-name="<?= e((string) $habit['name']) ?>"
        data-description="<?= e((string) ($habit['description'] ?? '')) ?>"
        data-tracking-mode="<?= e($mode) ?>"
        data-target="<?= e((string) (float) ($habit['target_per_period'] ?? 12)) ?>"
        data-current="<?= e((string) (float) ($habit['current_value'] ?? 0)) ?>"
        data-unit="<?= e((string) ($habit['unit'] ?? 'unidades')) ?>"
        data-progress="<?= e((string) (int) ($habit['progress_percent'] ?? 0)) ?>"
        data-months="<?= e(implode(',', $monthsCsv)) ?>"
        data-frequency="daily"
        data-tag="<?= (int) ($habit['tag_id'] ?? 0) ?>"
        data-is-system="0"
        role="button"
        tabindex="0"
    >
        <span class="habit-drag" data-drag-handle title="Arrastrar para cambiar de etiqueta u orden" aria-label="Arrastrar hábito">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
        </span>
        <span class="habit-num"><?= $num ?></span>
        <span class="habit-meta">
            <span class="habit-name"><?= e((string) $habit['name']) ?></span>
            <span class="muted small">
                <?php if ($mode === 'units'): ?>
                    <?= e(number_format((float) ($habit['current_value'] ?? 0), 0)) ?> /
                    <?= e(number_format((float) ($habit['target_per_period'] ?? 0), 0)) ?>
                    <?= e((string) ($habit['unit'] ?? 'unidades')) ?>
                    · <?= e(number_format((float) ($habit['progress_percent'] ?? 0), 0)) ?>%
                <?php elseif ($mode === 'months'): ?>
                    Meses · <?= e(number_format((float) ($habit['progress_percent'] ?? 0), 0)) ?>%
                <?php else: ?>
                    Diario · se renueva todos los días
                <?php endif; ?>
            </span>
        </span>
        <?php if ($mode === 'units'): ?>
            <form method="post" action="<?= e(form_action()) ?>" class="habit-toggle-form" data-lq-save onclick="event.stopPropagation()">
                <?= csrf_field() ?>
                <?= route_field('/habits/' . (int) $habit['id'] . '/units') ?>
                <input type="hidden" name="delta" value="1">
                <button type="submit" class="btn btn-ghost btn-sm" title="Sumar 1" <?= $vacationLocked ? 'disabled' : '' ?>>+1</button>
            </form>
        <?php elseif ($mode === 'months'): ?>
            <span class="muted small"><?= e(number_format((float) ($habit['progress_percent'] ?? 0), 0)) ?>%</span>
        <?php endif; ?>
        <form method="post" action="<?= e(form_action()) ?>" class="habit-toggle-form" data-habit-toggle onclick="event.stopPropagation()">
            <?= csrf_field() ?>
            <?= route_field('/habits/log') ?>
            <input type="hidden" name="habit_id" value="<?= (int) $habit['id'] ?>">
            <input type="hidden" name="date" value="<?= e($todayDate) ?>">
            <input type="hidden" name="status" value="<?= $done ? 'missed' : 'completed' ?>">
            <input type="hidden" name="redirect" value="<?= e($habitReturnPath) ?>">
            <label class="check-toggle" title="Marcar hecho hoy">
                <input type="checkbox" <?= $done ? 'checked' : '' ?> <?= $vacationLocked ? 'disabled' : '' ?> aria-label="Marcar <?= e((string) $habit['name']) ?>">
                <span></span>
            </label>
        </form>
    </li>
    <?php
};
?>
<section class="page-header with-actions">
    <div>
        <h1>Hábitos laborales</h1>
        <p class="muted">Se renuevan todos los días. Arrastralos para ordenarlos o moverlos de etiqueta.</p>
    </div>
    <div class="btn-row">
        <button type="button" class="btn btn-tag" data-open-work-tag-modal>+ Etiqueta</button>
        <button type="button" class="btn btn-primary" data-open-modal="habitModal">+ Nuevo hábito</button>
    </div>
</section>

<div class="card">
    <?php if ($vacationLocked): ?>
        <p class="vacation-lock-note">Modo vacaciones: estos hábitos están bloqueados.</p>
    <?php endif; ?>
    <ul class="habit-list work-habit-list<?= $vacationLocked ? ' habits-locked' : '' ?>">
        <?php if ($habits === [] && $workTags === []): ?>
            <li class="empty-state">Todavía no tenés hábitos laborales.</li>
        <?php endif; ?>
        <?php
        $habitIndex = 0;
        foreach ($workTags as $tag):
            $tid = (int) $tag['id'];
            $tagHabits = $byTag[$tid] ?? [];
            $color = WeeklyPlanService::normalizeTagColor($tag['color'] ?? 'lavender');
            ?>
            <li class="task-tag-divider tag-tint" data-color="<?= e($color) ?>" data-tag-id="<?= $tid ?>">
                <button
                    type="button"
                    class="task-tag-edit"
                    data-edit-work-tag
                    data-id="<?= $tid ?>"
                    data-name="<?= e((string) $tag['name']) ?>"
                    data-color="<?= e($color) ?>"
                    title="Editar etiqueta"
                >
                    <span><?= e((string) $tag['name']) ?></span>
                    <svg class="task-tag-edit-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
            </li>
            <?php foreach ($tagHabits as $habit):
                $habitIndex++;
                $renderHabitRow($habit, $habitIndex);
            endforeach; ?>
        <?php endforeach; ?>
        <?php if ($ungrouped !== [] && $workTags !== []): ?>
            <li class="task-tag-divider task-tag-divider--plain" data-tag-id="0">
                <span>Sin etiqueta</span>
            </li>
        <?php endif; ?>
        <?php foreach ($ungrouped as $habit):
            $habitIndex++;
            $renderHabitRow($habit, $habitIndex);
        endforeach; ?>
    </ul>
</div>

<dialog class="modal" id="habitEditModal">
    <form method="post" id="habitEditForm" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save novalidate>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="habitEditRoute" value="/habits/0">
        <header class="modal-head">
            <h2>Editar hábito</h2>
            <button type="button" class="icon-btn" data-close-modal aria-label="Cerrar">×</button>
        </header>
        <label class="field"><span>Nombre</span><input type="text" name="name" id="habitEditName" required maxlength="160"></label>
        <label class="field"><span>Descripción</span><textarea name="description" id="habitEditDescription" rows="2"></textarea></label>
        <?php $selectedTagId = 0; $tagSelectId = 'habitEditTag'; include dirname(__DIR__) . '/partials/work_habit_tag_field.php'; ?>
        <label class="field">
            <span>Medición</span>
            <select name="tracking_mode" id="habitEditTrackingMode">
                <option value="daily">Diario</option>
                <option value="months">Por meses (12)</option>
                <option value="units">Por unidades</option>
            </select>
        </label>
        <div class="form-grid-2" id="habitEditUnitsFields" hidden>
            <label class="field"><span>Meta</span><input type="number" name="target_per_period" id="habitEditTarget" min="1" value="12"></label>
            <label class="field"><span>Unidad</span><input type="text" name="unit" id="habitEditUnit" value="unidades"></label>
        </div>
        <div class="field" id="habitEditMonthsBlock" hidden>
            <div class="month-progress-head">
                <span>Meses <?= (int) $habitYear ?></span>
                <strong id="habitEditProgressLabel">0%</strong>
            </div>
            <p class="muted small">Tildá los meses en los que cumpliste este hábito.</p>
            <div class="month-grid" id="habitEditMonthGrid" data-habit-id="">
                <?php foreach ($monthLabels as $num => $label): ?>
                    <label class="month-chip">
                        <input type="checkbox" data-month="<?= (int) $num ?>" value="<?= (int) $num ?>">
                        <span><?= e($label) ?></span>
                    </label>
                <?php endforeach; ?>
            </div>
        </div>
        <div class="field" id="habitEditUnitsBlock" hidden>
            <div class="month-progress-head">
                <span>Progreso</span>
                <strong id="habitEditUnitsLabel">0%</strong>
            </div>
            <div class="units-grid units-grid--2">
                <label class="field">
                    <span>Hechas</span>
                    <input type="number" id="habitEditCurrent" min="0" step="1" value="0">
                </label>
                <label class="field">
                    <span>Meta</span>
                    <input type="number" id="habitEditTargetLive" min="1" step="1" value="12">
                </label>
            </div>
            <div class="btn-row" style="margin-top:10px">
                <button type="button" class="btn btn-ghost btn-sm" id="habitEditUnitsPlus">+1</button>
                <button type="button" class="btn btn-primary btn-sm" id="habitEditUnitsSave">Guardar unidades</button>
            </div>
        </div>
        <footer class="modal-foot modal-foot-split">
            <div class="btn-row">
                <button type="submit" form="habitArchiveForm" class="btn btn-ghost">Archivar</button>
                <button type="submit" form="habitDeleteForm" class="btn btn-danger" onclick="return confirm('¿Eliminar este hábito?');">Eliminar</button>
            </div>
            <div class="btn-row">
                <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
                <button type="submit" class="btn btn-primary">Guardar</button>
            </div>
        </footer>
    </form>
    <form method="post" id="habitArchiveForm" action="<?= e(form_action()) ?>" hidden data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="habitArchiveRoute" value="/habits/0/archive">
    </form>
    <form method="post" id="habitDeleteForm" action="<?= e(form_action()) ?>" hidden data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="habitDeleteRoute" value="/habits/0/delete">
    </form>
    <form method="post" id="habitMonthToggleForm" action="<?= e(form_action()) ?>" hidden>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="habitMonthRoute" value="/habits/0/months">
        <input type="hidden" name="year" value="<?= (int) $habitYear ?>">
        <input type="hidden" name="month" id="habitMonthValue" value="">
    </form>
    <form method="post" id="habitUnitsForm" action="<?= e(form_action()) ?>" hidden>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="habitUnitsRoute" value="/habits/0/units">
    </form>
</dialog>

<dialog class="modal" id="habitModal">
    <form method="post" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save>
        <?= csrf_field() ?>
        <?= route_field('/habits-laborales') ?>
        <header class="modal-head">
            <h2>Nuevo hábito laboral</h2>
            <button type="button" class="icon-btn" data-close-modal aria-label="Cerrar">×</button>
        </header>
        <label class="field"><span>Nombre</span><input type="text" name="name" required maxlength="160" placeholder="Ej. Revisar mail"></label>
        <label class="field"><span>Descripción</span><textarea name="description" rows="2"></textarea></label>
        <?php $selectedTagId = 0; $tagSelectId = 'workHabitTag'; include dirname(__DIR__) . '/partials/work_habit_tag_field.php'; ?>
        <label class="field">
            <span>¿Cómo lo medís?</span>
            <select name="tracking_mode" id="habitTrackingMode">
                <option value="daily">Diario (check del día)</option>
                <option value="months">Por meses (tildar los 12 del año)</option>
                <option value="units">Por unidades (sesiones, tickets…)</option>
            </select>
        </label>
        <div class="form-grid-2" id="habitUnitsFields" hidden>
            <label class="field">
                <span>Meta (cantidad)</span>
                <input type="number" name="target_per_period" min="1" value="12">
            </label>
            <label class="field">
                <span>Unidad</span>
                <input type="text" name="unit" value="unidades">
            </label>
        </div>
        <input type="hidden" name="frequency_type" value="daily">
        <footer class="modal-foot">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Crear</button>
        </footer>
    </form>
</dialog>

<dialog class="modal" id="workHabitTagModal">
    <form method="post" id="workHabitTagForm" action="<?= e(form_action()) ?>" class="stack-form" data-lq-save>
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="workHabitTagRoute" value="/habits-laborales/tags">
        <input type="hidden" name="redirect" value="/habits-laborales">
        <header class="modal-head">
            <h2 id="workHabitTagModalTitle">Nueva etiqueta</h2>
            <button type="button" class="icon-btn" data-close-modal aria-label="Cerrar">×</button>
        </header>
        <label class="field">
            <span>Nombre</span>
            <input type="text" name="name" id="workHabitTagName" required maxlength="80" placeholder="Ej. Mail, Seguimiento">
        </label>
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
        <footer class="modal-foot modal-foot-split">
            <button type="submit" class="btn btn-danger" form="workHabitTagDeleteForm" id="workHabitTagDelete" hidden>Eliminar</button>
            <div class="btn-row">
                <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
                <button type="submit" class="btn btn-primary" id="workHabitTagSubmit">Crear etiqueta</button>
            </div>
        </footer>
    </form>
    <form method="post" id="workHabitTagDeleteForm" action="<?= e(form_action()) ?>" hidden data-lq-save onsubmit="return confirm('¿Eliminar esta etiqueta? Los hábitos quedan sin etiqueta.');">
        <?= csrf_field() ?>
        <input type="hidden" name="r" id="workHabitTagDeleteRoute" value="/habits-laborales/tags/0/delete">
        <input type="hidden" name="redirect" value="/habits-laborales">
    </form>
</dialog>
