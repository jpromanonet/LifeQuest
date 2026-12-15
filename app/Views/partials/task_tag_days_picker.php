<?php
/**
 * Días en los que aparece el corte visual de la etiqueta.
 *
 * @var list<int> $selectedTagDays
 * @var string $inputName
 */
$selectedTagDays = $selectedTagDays ?? [1, 2, 3, 4, 5, 6, 7];
$selectedMap = [];
foreach ($selectedTagDays as $d) {
    $selectedMap[(int) $d] = true;
}
$inputName = $inputName ?? 'tag_days[]';
?>
<fieldset class="task-repeat-picker task-tag-days-picker">
    <legend class="sr-only">Días de esta etiqueta</legend>
    <span class="task-repeat-label" aria-hidden="true">Visible en</span>
    <?php foreach (WeeklyPlanService::DAY_LABELS as $dow => $label): ?>
        <label class="task-repeat-chip">
            <input type="checkbox" name="<?= e($inputName) ?>" value="<?= (int) $dow ?>"<?= isset($selectedMap[$dow]) ? ' checked' : '' ?>>
            <span><?= e($label) ?></span>
        </label>
    <?php endforeach; ?>
</fieldset>
