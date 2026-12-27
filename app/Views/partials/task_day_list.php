<?php
/**
 * Lista de tareas del día, partida en Laborales / Personales, con cortes de etiqueta.
 *
 * @var list<array<string,mixed>> $tasks
 * @var list<array<string,mixed>> $taskTags
 * @var string $returnPath
 * @var bool $showDelete
 * @var string $dayFilter
 * @var int|null $dayDow ISO weekday 1–7
 */
$tasks = $tasks ?? [];
$taskTags = $taskTags ?? [];
$returnPath = $returnPath ?? '/weekly';
$showDelete = !empty($showDelete);
$dayFilter = $dayFilter ?? '';
$tagEditable = !empty($tagEditable);
$dayDow = isset($dayDow) ? (int) $dayDow : 0;
if ($dayDow < 1 && $tasks !== []) {
    try {
        $dayDow = (int) (new DateTimeImmutable((string) ($tasks[0]['task_date'] ?? '')))->format('N');
    } catch (Throwable) {
        $dayDow = 0;
    }
}

$groups = [
    'work' => ['label' => 'Laborales', 'items' => []],
    'personal' => ['label' => 'Personales', 'items' => []],
];
foreach ($tasks as $task) {
    $kind = (($task['task_kind'] ?? '') === 'work') ? 'work' : 'personal';
    $groups[$kind]['items'][] = $task;
}

$tagsByKind = ['work' => [], 'personal' => []];
foreach ($taskTags as $tag) {
    $kind = (($tag['task_kind'] ?? '') === 'work') ? 'work' : 'personal';
    $days = $tag['weekdays'] ?? [];
    if ($dayDow >= 1 && $days !== [] && !in_array($dayDow, $days, true)) {
        continue;
    }
    $tagsByKind[$kind][] = $tag;
}

$renderTaskRow = static function (array $task, string $kind, int $taskIndex) use ($returnPath, $showDelete, $dayFilter): void {
    $done = (int) ($task['is_done'] ?? 0) === 1;
    $itemLinks = $task['links'] ?? decode_item_links($task['links_json'] ?? null);
    ?>
    <li class="habit-row weekly-task-row<?= $done ? ' is-done' : '' ?>" data-task-id="<?= (int) $task['id'] ?>" data-task-kind="<?= e($kind) ?>" data-tag-id="<?= (int) ($task['tag_id'] ?? 0) ?>">
        <span class="habit-drag" data-drag-handle title="Arrastrar para cambiar de tipo u orden" aria-label="Arrastrar tarea">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
        </span>
        <span class="habit-num task-num"><?= (int) $taskIndex + 1 ?></span>
        <form method="post" action="<?= e(form_action()) ?>" class="habit-toggle-form" data-task-toggle>
            <?= csrf_field() ?>
            <?= route_field('/weekly/' . (int) $task['id'] . '/toggle') ?>
            <input type="hidden" name="status" value="<?= $done ? 'pending' : 'completed' ?>">
            <input type="hidden" name="redirect" value="<?= e($returnPath) ?>">
            <label class="check-toggle">
                <input type="checkbox" <?= $done ? 'checked' : '' ?> aria-label="Marcar <?= e((string) $task['title']) ?>">
                <span></span>
            </label>
        </form>
        <span class="habit-name">
            <?= e((string) $task['title']) ?>
            <?php include __DIR__ . '/task_when.php'; ?>
            <?php include __DIR__ . '/task_flags.php'; ?>
        </span>
        <div class="weekly-task-actions">
            <?php include __DIR__ . '/item_links_btn.php'; ?>
            <button type="button" class="btn btn-ghost btn-sm task-expand-btn" data-task-expand aria-expanded="false" title="Imagen y pasos">▾</button>
            <button
                type="button"
                class="btn btn-ghost btn-sm"
                data-edit-task
                data-id="<?= (int) $task['id'] ?>"
                data-title="<?= e((string) $task['title']) ?>"
                data-date="<?= e((string) $task['task_date']) ?>"
                data-kind="<?= e($kind) ?>"
                data-tag="<?= (int) ($task['tag_id'] ?? 0) ?>"
                data-notes="<?= e((string) ($task['notes'] ?? '')) ?>"
                data-links="<?= e(json_encode($itemLinks, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '[]') ?>"
                data-start="<?= e(format_task_time($task['start_time'] ?? null)) ?>"
                data-minutes="<?= e((string) ((int) ($task['estimated_minutes'] ?? 0) > 0 ? (int) $task['estimated_minutes'] : '')) ?>"
            >Editar</button>
            <?php if ($showDelete): ?>
                <form method="post" action="<?= e(form_action()) ?>" data-lq-save onsubmit="return confirm('¿Eliminar esta tarea?');">
                    <?= csrf_field() ?>
                    <?= route_field('/weekly/' . (int) $task['id'] . '/delete') ?>
                    <input type="hidden" name="filter_day" value="<?= e($dayFilter) ?>">
                    <button type="submit" class="btn btn-danger btn-sm">×</button>
                </form>
            <?php endif; ?>
        </div>
        <?php include __DIR__ . '/task_detail.php'; ?>
    </li>
    <?php
};
?>
<ul class="habit-list weekly-task-list">
    <?php foreach ($groups as $kind => $group):
        $kindTags = $tagsByKind[$kind] ?? [];
        $usedTagIds = [];
        foreach ($kindTags as $tag) {
            $usedTagIds[(int) $tag['id']] = true;
        }
        $ungrouped = [];
        $byTag = [];
        foreach ($group['items'] as $task) {
            $tid = (int) ($task['tag_id'] ?? 0);
            if ($tid > 0 && isset($usedTagIds[$tid])) {
                $byTag[$tid][] = $task;
            } else {
                $ungrouped[] = $task;
            }
        }
        $taskIndex = 0;
        ?>
        <li class="task-kind-divider" data-task-kind="<?= e($kind) ?>">
            <span><?= e((string) $group['label']) ?></span>
        </li>
        <li class="empty-state muted small task-kind-empty" data-empty-kind="<?= e($kind) ?>" <?= $group['items'] === [] && $kindTags === [] ? '' : 'hidden' ?>>Sin tareas</li>
        <?php foreach ($kindTags as $tag):
            $tid = (int) $tag['id'];
            $tagTasks = $byTag[$tid] ?? [];
            $color = WeeklyPlanService::normalizeTagColor($tag['color'] ?? 'lavender');
            ?>
            <li class="task-tag-divider tag-tint" data-color="<?= e($color) ?>" data-task-kind="<?= e($kind) ?>" data-tag-id="<?= $tid ?>">
                <?php if ($tagEditable): ?>
                    <button
                        type="button"
                        class="task-tag-edit"
                        data-edit-tag
                        data-id="<?= $tid ?>"
                        data-name="<?= e((string) $tag['name']) ?>"
                        data-kind="<?= e($kind) ?>"
                        data-color="<?= e($color) ?>"
                        data-days="<?= e(implode(',', array_map('intval', $tag['weekdays'] ?? []))) ?>"
                        title="Editar etiqueta"
                    >
                        <span><?= e((string) $tag['name']) ?></span>
                        <svg class="task-tag-edit-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                <?php else: ?>
                    <span><?= e((string) $tag['name']) ?></span>
                <?php endif; ?>
            </li>
            <?php foreach ($tagTasks as $task):
                $renderTaskRow($task, $kind, $taskIndex);
                $taskIndex++;
            endforeach; ?>
        <?php endforeach; ?>
        <?php if ($ungrouped !== [] && $kindTags !== []): ?>
            <li class="task-tag-divider task-tag-divider--plain" data-task-kind="<?= e($kind) ?>">
                <span>Sin etiqueta</span>
            </li>
        <?php endif; ?>
        <?php foreach ($ungrouped as $task):
            $renderTaskRow($task, $kind, $taskIndex);
            $taskIndex++;
        endforeach; ?>
    <?php endforeach; ?>
</ul>
