<?php
/**
 * Selector de etiqueta de hábitos laborales.
 *
 * @var list<array<string,mixed>> $workTags
 * @var int|string|null $selectedTagId
 * @var string $tagSelectId
 */
$workTags = $workTags ?? [];
$selectedTagId = (int) ($selectedTagId ?? 0);
$tagSelectId = $tagSelectId ?? 'workHabitTag';
?>
<label class="field">
    <span>Etiqueta</span>
    <select name="tag_id" id="<?= e($tagSelectId) ?>">
        <option value="">Sin etiqueta</option>
        <?php foreach ($workTags as $tag): ?>
            <option
                value="<?= (int) $tag['id'] ?>"
                <?= $selectedTagId === (int) $tag['id'] ? 'selected' : '' ?>
            ><?= e((string) $tag['name']) ?></option>
        <?php endforeach; ?>
    </select>
</label>
