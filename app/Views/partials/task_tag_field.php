<?php
/**
 * Selector de etiqueta de corte (filtrado por tipo laboral/personal en JS).
 *
 * @var list<array<string,mixed>> $taskTags
 * @var int|string|null $selectedTagId
 * @var string $tagSelectId
 */
$taskTags = $taskTags ?? [];
$selectedTagId = (int) ($selectedTagId ?? 0);
$tagSelectId = $tagSelectId ?? 'weeklyTaskTag';
?>
<label class="field">
    <span>Etiqueta de corte</span>
    <select name="tag_id" id="<?= e($tagSelectId) ?>" data-task-tag-select>
        <option value="">Sin etiqueta</option>
        <?php foreach ($taskTags as $tag): ?>
            <option
                value="<?= (int) $tag['id'] ?>"
                data-kind="<?= e((string) ($tag['task_kind'] ?? 'personal')) ?>"
                data-color="<?= e(WeeklyPlanService::normalizeTagColor($tag['color'] ?? 'lavender')) ?>"
                <?= $selectedTagId === (int) $tag['id'] ? 'selected' : '' ?>
            ><?= e((string) $tag['name']) ?></option>
        <?php endforeach; ?>
    </select>
</label>
