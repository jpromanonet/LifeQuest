<?php

declare(strict_types=1);

final class HabitsController
{
    private HabitService $habits;
    private AuditService $audit;

    public function __construct()
    {
        $this->habits = new HabitService();
        $this->audit = new AuditService();
    }

    public function index(): void
    {
        Auth::requireLogin();
        $userId = Auth::id();
        $this->habits->ensureSystemHabits($userId);

        $now = now_local();
        $todayYmd = $now->format('Y-m-d');
        $habitDate = $this->resolveHabitDate($now, isset($_GET['date']) ? (string) $_GET['date'] : null);
        $habitDateYmd = $habitDate->format('Y-m-d');
        $isHabitToday = $habitDateYmd === $todayYmd;

        $habitDow = (int) $habitDate->format('N');
        $habitMonday = $habitDate->modify('-' . ($habitDow - 1) . ' days');
        $currentWeekMonday = $now->modify('-' . ((int) $now->format('N') - 1) . ' days');
        $isCurrentHabitWeek = $habitMonday->format('Y-m-d') === $currentWeekMonday->format('Y-m-d');
        $prevWeekTarget = $habitMonday->modify('-7 days')->format('Y-m-d');
        $nextSameDow = $habitDate->modify('+7 days');
        $nextWeekTarget = $nextSameDow->format('Y-m-d') > $todayYmd
            ? $todayYmd
            : $nextSameDow->format('Y-m-d');
        $canGoNextWeek = $habitMonday->format('Y-m-d') < $currentWeekMonday->format('Y-m-d');

        $dayNames = [
            1 => 'Lunes', 2 => 'Martes', 3 => 'Miércoles', 4 => 'Jueves',
            5 => 'Viernes', 6 => 'Sábado', 7 => 'Domingo',
        ];
        $habitWeekDays = [];
        for ($i = 0; $i < 7; $i++) {
            $day = $habitMonday->modify('+' . $i . ' day');
            $ymd = $day->format('Y-m-d');
            if ($ymd > $todayYmd) {
                continue;
            }
            $habitWeekDays[] = [
                'date' => $ymd,
                'label' => $dayNames[(int) $day->format('N')] . ' ' . $day->format('j/n'),
                'is_today' => $ymd === $todayYmd,
            ];
        }

        $list = $this->habits->listActive($userId);
        $suggestedFriend = (new FriendService())->nextSuggestion($userId, $habitDateYmd);
        $logsDay = $this->habits->logsForDate($userId, $habitDateYmd);

        $habitYear = (int) $now->format('Y');
        foreach ($list as &$habit) {
            $habit['log'] = $logsDay[(int) $habit['id']] ?? null;
            $habit['log_status'] = $habit['log']['status'] ?? null;
            $habit['log_quantity'] = isset($habit['log']['quantity']) ? (float) $habit['log']['quantity'] : 0.0;
            if (($habit['habit_key'] ?? '') === HabitService::KEY_TALK_FRIEND) {
                $habit['suggested_friend'] = $suggestedFriend;
            }
            if (($habit['tracking_mode'] ?? '') === 'months') {
                $mp = $this->habits->monthProgress($userId, (int) $habit['id'], $habitYear);
                $habit['month_checks'] = $mp['months'];
                $habit['progress_percent'] = $mp['percent'];
                $habit['months_checked'] = $mp['checked'];
            }
        }
        unset($habit);

        $selected = null;
        $streak = ['current_streak' => 0, 'best_streak' => 0];
        $recentLogs = [];
        $selectedMonths = MonthProgress::emptyMap();
        $selectedId = (int) (input('id') ?: 0);
        if ($selectedId > 0) {
            $selected = $this->habits->find($userId, $selectedId);
            if ($selected && $this->habits->isSystem($selected)) {
                $selected = null;
            }
            if ($selected) {
                $streak = $this->habits->streak($selectedId);
                $recentLogs = $this->recentLogs($selectedId, 30);
                if (($selected['tracking_mode'] ?? '') === 'months') {
                    $mp = $this->habits->monthProgress($userId, $selectedId, $habitYear);
                    $selectedMonths = $mp['months'];
                    $selected['progress_percent'] = $mp['percent'];
                    $selected['months_checked'] = $mp['checked'];
                    $selected['month_checks'] = $mp['months'];
                }
            }
        }

        $habitReturnPath = $isHabitToday
            ? '/habits'
            : '/habits?' . http_build_query(['date' => $habitDateYmd]);

        $vacationLocked = $this->habits->isVacationDay($userId, $habitDateYmd);

        view('habits/index', [
            'title' => 'Hábitos personales',
            'currentNav' => 'habits',
            'vacationLocked' => $vacationLocked,
            'habits' => $list,
            'selected' => $selected,
            'selectedMonths' => $selectedMonths,
            'monthLabels' => MonthProgress::MONTH_LABELS,
            'habitYear' => $habitYear,
            'streak' => $streak,
            'recentLogs' => $recentLogs,
            'todayDate' => $todayYmd,
            'habitDate' => $habitDateYmd,
            'isHabitToday' => $isHabitToday,
            'habitWeekDays' => $habitWeekDays,
            'habitPrevWeek' => $prevWeekTarget,
            'habitNextWeek' => $nextWeekTarget,
            'canGoNextHabitWeek' => $canGoNextWeek,
            'isCurrentHabitWeek' => $isCurrentHabitWeek,
            'habitReturnPath' => $habitReturnPath,
            'flashSuccess' => flash('success'),
            'flashError' => flash('error'),
        ]);
    }

    private function resolveHabitDate(DateTimeImmutable $now, ?string $raw): DateTimeImmutable
    {
        $todayYmd = $now->format('Y-m-d');
        if ($raw === null || $raw === '') {
            return $now;
        }
        $raw = trim($raw);
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $raw)) {
            return $now;
        }
        try {
            $candidate = new DateTimeImmutable($raw, $now->getTimezone());
        } catch (Throwable) {
            return $now;
        }
        if ($candidate->format('Y-m-d') > $todayYmd) {
            return $now;
        }
        return $candidate;
    }

    public function store(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();

        try {
            $payload = $this->habitPayloadFromRequest();
            $payload['scope'] = HabitService::SCOPE_PERSONAL;
            if ($payload['name'] === '') {
                throw new InvalidArgumentException('El nombre del hábito es obligatorio.');
            }
            $id = $this->habits->create($userId, $payload);
            $this->audit->log($userId, 'habit.create', 'habit', $id);
            respond_saved('Hábito creado.', '/habits');
        } catch (Throwable $e) {
            respond_error('No se pudo crear el hábito: ' . $e->getMessage(), '/habits');
        }
    }

    public function workIndex(): void
    {
        Auth::requireLogin();
        $userId = Auth::id();
        $this->habits->ensureSchema();

        $now = now_local();
        $todayYmd = $now->format('Y-m-d');
        $list = $this->habits->listActive($userId, HabitService::SCOPE_WORK);
        $logsDay = $this->habits->logsForDate($userId, $todayYmd);
        $habitYear = (int) $now->format('Y');
        foreach ($list as &$habit) {
            $habit['log'] = $logsDay[(int) $habit['id']] ?? null;
            $habit['log_status'] = $habit['log']['status'] ?? null;
            $habit['log_quantity'] = isset($habit['log']['quantity']) ? (float) $habit['log']['quantity'] : 0.0;
            if (($habit['tracking_mode'] ?? '') === 'months') {
                $mp = $this->habits->monthProgress($userId, (int) $habit['id'], $habitYear);
                $habit['month_checks'] = $mp['months'];
                $habit['progress_percent'] = $mp['percent'];
                $habit['months_checked'] = $mp['checked'];
            }
        }
        unset($habit);

        view('work_habits/index', [
            'title' => 'Hábitos laborales',
            'currentNav' => 'work_habits',
            'habits' => $list,
            'workTags' => $this->habits->listWorkTags($userId),
            'monthLabels' => MonthProgress::MONTH_LABELS,
            'habitYear' => $habitYear,
            'todayDate' => $todayYmd,
            'vacationLocked' => $this->habits->isVacationDay($userId, $todayYmd),
            'flashSuccess' => flash('success'),
            'flashError' => flash('error'),
        ]);
    }

    public function storeWork(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        try {
            $payload = $this->habitPayloadFromRequest();
            $payload['scope'] = HabitService::SCOPE_WORK;
            $payload['frequency_type'] = 'daily';
            $payload['days'] = null;
            $payload['tag_id'] = input('tag_id');
            if ($payload['name'] === '') {
                throw new InvalidArgumentException('El nombre del hábito es obligatorio.');
            }
            $id = $this->habits->create($userId, $payload);
            $this->audit->log($userId, 'habit.create', 'habit', $id, ['scope' => 'work']);
            respond_saved('Hábito laboral creado.', '/habits-laborales');
        } catch (Throwable $e) {
            respond_error('No se pudo crear el hábito: ' . $e->getMessage(), '/habits-laborales');
        }
    }

    public function storeWorkTag(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        try {
            $id = $this->habits->createWorkTag($userId, [
                'name' => input('name'),
                'color' => input('color'),
            ]);
            $this->audit->log($userId, 'habit.work_tag_create', 'work_habit_tag', $id);
            respond_saved('Etiqueta creada.', '/habits-laborales');
        } catch (Throwable $e) {
            respond_error('No se pudo crear la etiqueta: ' . $e->getMessage(), '/habits-laborales');
        }
    }

    public function updateWorkTag(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $tagId = (int) $id;
        try {
            $this->habits->updateWorkTag($userId, $tagId, [
                'name' => input('name'),
                'color' => input('color'),
            ]);
            $this->audit->log($userId, 'habit.work_tag_update', 'work_habit_tag', $tagId);
            respond_saved('Etiqueta actualizada.', '/habits-laborales');
        } catch (Throwable $e) {
            respond_error('No se pudo actualizar la etiqueta: ' . $e->getMessage(), '/habits-laborales');
        }
    }

    public function destroyWorkTag(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $tagId = (int) $id;
        try {
            $this->habits->deleteWorkTag($userId, $tagId);
            $this->audit->log($userId, 'habit.work_tag_delete', 'work_habit_tag', $tagId);
            respond_saved('Etiqueta eliminada.', '/habits-laborales');
        } catch (Throwable $e) {
            respond_error('No se pudo eliminar la etiqueta.', '/habits-laborales');
        }
    }

    public function reorderWork(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $raw = input('items') ?? input('order') ?? [];
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $raw = is_array($decoded) ? $decoded : [];
        }
        $items = [];
        if (is_array($raw)) {
            foreach ($raw as $row) {
                if (is_array($row)) {
                    $items[] = [
                        'id' => (int) ($row['id'] ?? 0),
                        'tag_id' => (int) ($row['tag_id'] ?? 0),
                    ];
                } else {
                    $items[] = ['id' => (int) $row, 'tag_id' => 0];
                }
            }
        }
        try {
            $this->habits->reorder($userId, $items, HabitService::SCOPE_WORK);
            $this->audit->log($userId, 'habit.work_reorder', 'habit', null, ['items' => $items]);
            if ($this->wantsJson()) {
                json_response(['ok' => true]);
            }
            flash('success', 'Orden actualizado.');
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false], 422);
            }
            flash('error', 'No se pudo reordenar.');
        }
        redirect('/habits-laborales');
    }

    public function toggleVacation(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $today = now_local()->format('Y-m-d');
        $on = (string) input('on', '0') === '1';
        try {
            $this->habits->setVacationDay($userId, $today, $on);
            $this->audit->log($userId, $on ? 'vacation.on' : 'vacation.off', 'vacation', null, ['date' => $today]);
            respond_saved($on ? 'Modo vacaciones activado.' : 'Modo vacaciones desactivado.', '/today');
        } catch (Throwable $e) {
            respond_error('No se pudo cambiar el modo vacaciones.', '/today');
        }
    }

    public function update(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;

        try {
            $payload = $this->habitPayloadFromRequest();
            $existing = $this->habits->find($userId, $habitId);
            $home = $this->homeForHabit($existing);
            if ($existing && ($existing['scope'] ?? '') === HabitService::SCOPE_WORK) {
                $payload['frequency_type'] = 'daily';
                $payload['days'] = null;
                $payload['tag_id'] = input('tag_id');
            }
            if ($payload['name'] === '') {
                throw new InvalidArgumentException('El nombre del hábito es obligatorio.');
            }
            $this->habits->update($userId, $habitId, $payload);
            $this->audit->log($userId, 'habit.update', 'habit', $habitId);
            respond_saved('Hábito actualizado.', $home);
        } catch (Throwable $e) {
            respond_error('No se pudo actualizar el hábito: ' . $e->getMessage(), $this->homeForHabit($this->habits->find($userId, $habitId)));
        }
    }

    public function archive(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;

        try {
            $home = $this->homeForHabit($this->habits->find($userId, $habitId));
            $this->habits->archive($userId, $habitId);
            $this->audit->log($userId, 'habit.archive', 'habit', $habitId);
            respond_saved('Hábito archivado.', $home);
        } catch (Throwable $e) {
            respond_error('No se pudo archivar el hábito.', '/habits');
        }
    }

    public function destroy(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;

        try {
            $home = $this->homeForHabit($this->habits->find($userId, $habitId));
            $this->habits->delete($userId, $habitId);
            $this->audit->log($userId, 'habit.delete', 'habit', $habitId);
            respond_saved('Hábito eliminado.', $home);
        } catch (Throwable $e) {
            respond_error('No se pudo eliminar el hábito.', '/habits');
        }
    }

    public function reorder(): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();

        $ids = input('order') ?? input('ids') ?? [];
        if (is_string($ids)) {
            $decoded = json_decode($ids, true);
            $ids = is_array($decoded) ? $decoded : array_filter(array_map('intval', explode(',', $ids)));
        }
        if (!is_array($ids)) {
            $ids = [];
        }

        try {
            $this->habits->reorder($userId, array_map('intval', $ids), HabitService::SCOPE_PERSONAL);
            $this->audit->log($userId, 'habit.reorder', 'habit', null, ['order' => $ids]);
            if ($this->wantsJson()) {
                json_response(['ok' => true]);
            }
            flash('success', 'Orden actualizado.');
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false], 422);
            }
            flash('error', 'No se pudo reordenar.');
        }
        redirect('/habits');
    }

    public function log(?string $id = null): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();

        $habitId = (int) ($id ?: input('habit_id', 0));
        $status = (string) input('status', 'completed');
        $date = (string) (input('date') ?: input('log_date') ?: now_local()->format('Y-m-d'));
        $quantity = input('quantity');
        $note = input('note');

        $qty = $quantity !== null && $quantity !== '' ? (float) $quantity : null;

        try {
            $this->habits->log($userId, $habitId, $date, $status, $qty, $note !== null ? (string) $note : null);
            $this->syncFriendTalk($userId, $habitId, $date, $status);
            $this->audit->log($userId, 'habit.log', 'habit', $habitId, [
                'date' => $date,
                'status' => $status,
            ]);

            if ($this->wantsJson()) {
                json_response([
                    'ok' => true,
                    'habit_id' => $habitId,
                    'date' => $date,
                    'status' => $status,
                ]);
            }

            $redirectTo = (string) (input('redirect') ?: '/today');
            redirect($redirectTo);
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false, 'error' => 'No se pudo registrar el hábito'], 422);
            }
            flash('error', 'No se pudo registrar el hábito.');
            redirect((string) (input('redirect') ?: '/habits'));
        }
    }

    public function toggleMonth(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;
        $month = (int) (input('month') ?: 0);
        $year = (int) (input('year') ?: now_local()->format('Y'));

        try {
            $progress = $this->habits->toggleMonth($userId, $habitId, $year, $month);
            $this->audit->log($userId, 'habit.month_toggle', 'habit', $habitId, [
                'year' => $year,
                'month' => $month,
            ]);
            if ($this->wantsJson()) {
                json_response(['ok' => true, 'progress' => $progress]);
            }
            flash('success', 'Mes actualizado.');
            redirect($this->homeForHabit($this->habits->find($userId, $habitId)));
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false, 'error' => $e->getMessage()], 422);
            }
            flash('error', 'No se pudo actualizar el mes.');
            redirect('/habits');
        }
    }

    public function addQty(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;
        $delta = (float) input('delta', 0);
        $date = (string) (input('date') ?: now_local()->format('Y-m-d'));
        $habit = $this->habits->find($userId, $habitId);
        $key = (string) ($habit['habit_key'] ?? '');
        $allowed = $key === HabitService::KEY_FRUIT
            ? [-1, 1]
            : [-500, -250, 250, 500];
        if (!in_array((int) $delta, $allowed, true)) {
            if ($this->wantsJson()) {
                json_response(['ok' => false, 'error' => 'Cantidad inválida.'], 422);
            }
            flash('error', 'Cantidad inválida.');
            redirect((string) (input('redirect') ?: '/today'));
            return;
        }
        try {
            $progress = $this->habits->addDailyQuantity($userId, $habitId, $date, $delta);
            $this->audit->log($userId, 'habit.qty', 'habit', $habitId, $progress);
            if ($this->wantsJson()) {
                json_response(['ok' => true, 'progress' => $progress]);
            }
            if ($key === HabitService::KEY_FRUIT) {
                flash('success', $progress['done'] ? '3 frutas completadas.' : 'Fruta registrada.');
            } else {
                flash('success', $progress['done'] ? '2 litros alcanzados.' : 'Agua actualizada.');
            }
            redirect((string) (input('redirect') ?: '/today'));
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false, 'error' => 'No se pudo actualizar.'], 422);
            }
            flash('error', 'No se pudo actualizar.');
            redirect((string) (input('redirect') ?: '/today'));
        }
    }

    public function bumpUnits(string $id): void
    {
        Auth::requireLogin();
        verify_csrf();
        $userId = Auth::id();
        $habitId = (int) $id;
        $delta = input('delta');
        $set = input('current_value');
        $target = input('target_per_period');

        try {
            if ($set !== null && $set !== '') {
                $targetVal = ($target !== null && $target !== '') ? (float) $target : null;
                $result = $this->habits->setUnits($userId, $habitId, (float) $set, $targetVal);
            } else {
                $result = $this->habits->bumpUnits($userId, $habitId, $delta !== null && $delta !== '' ? (float) $delta : 1.0);
            }
            $this->audit->log($userId, 'habit.units', 'habit', $habitId, $result);
            if ($this->wantsJson()) {
                json_response(['ok' => true, 'progress' => $result]);
            }
            flash('success', 'Progreso actualizado.');
            redirect($this->homeForHabit($this->habits->find($userId, $habitId)));
        } catch (Throwable $e) {
            if ($this->wantsJson()) {
                json_response(['ok' => false, 'error' => $e->getMessage()], 422);
            }
            flash('error', 'No se pudo actualizar las unidades.');
            redirect('/habits');
        }
    }

    /** @param array<string,mixed>|null $habit */
    private function homeForHabit(?array $habit): string
    {
        if ($habit && ($habit['scope'] ?? '') === HabitService::SCOPE_WORK) {
            return '/habits-laborales';
        }
        return '/habits';
    }

    /** @return array<string, mixed> */
    private function habitPayloadFromRequest(): array
    {
        $days = input('days') ?? input('schedule_days');
        if (is_string($days)) {
            $days = array_filter(array_map('intval', explode(',', $days)));
        }

        $tracking = (string) (input('tracking_mode') ?: 'months');
        if (!in_array($tracking, ['months', 'units', 'daily'], true)) {
            $tracking = 'months';
        }

        $unitDefault = $tracking === 'units' ? 'unidad' : ($tracking === 'months' ? 'mes' : 'vez');

        $payload = [
            'name' => trim((string) input('name', '')),
            'description' => input('description'),
            'area_id' => null,
            'frequency_type' => input('frequency_type') ?: ($tracking === 'daily' ? 'daily' : 'monthly'),
            'tracking_mode' => $tracking,
            'target_per_period' => (int) (input('target_per_period') ?: ($tracking === 'months' ? 12 : 1)),
            'unit' => input('unit') ?: $unitDefault,
            'minimum_value' => input('minimum_value') ?: null,
            'preferred_time' => input('preferred_time') ?: 'anytime',
            'start_date' => input('start_date') ?: null,
            'end_date' => input('end_date') ?: null,
            'linked_goal_id' => input('linked_goal_id') ?: null,
            'notes' => input('notes'),
            'days' => is_array($days) ? $days : null,
            'habit_key' => input('habit_key') ?: null,
        ];

        $currentValue = input('current_value');
        if ($currentValue !== null && $currentValue !== '') {
            $payload['current_value'] = (float) $currentValue;
        }

        return $payload;
    }

    /** @return list<array<string, mixed>> */
    private function recentLogs(int $habitId, int $limit): array
    {
        $stmt = Database::pdo()->prepare(
            'SELECT * FROM habit_logs
             WHERE habit_id = :habit_id
             ORDER BY log_date DESC
             LIMIT ' . max(1, $limit)
        );
        $stmt->execute(['habit_id' => $habitId]);
        return $stmt->fetchAll();
    }

    private function syncFriendTalk(int $userId, int $habitId, string $date, string $status): void
    {
        $habit = $this->habits->find($userId, $habitId);
        if ($habit === null || ($habit['habit_key'] ?? '') !== HabitService::KEY_TALK_FRIEND) {
            return;
        }
        $friends = new FriendService();
        $existing = $friends->talkedOnDate($userId, $date);
        if ($status === 'completed' || $status === 'partial') {
            if ($existing !== null) {
                return; // Ya quedó fijo el/la del día
            }
            $friendId = (int) input('friend_id', 0);
            if ($friendId < 1) {
                $suggested = $friends->suggestionForDate($userId, $date);
                $friendId = (int) ($suggested['id'] ?? 0);
            }
            if ($friendId > 0) {
                $friends->recordTalk($userId, $friendId, $date);
            }
            return;
        }
        $friends->clearTalksOnDate($userId, $date);
    }

    private function wantsJson(): bool
    {
        $xhr = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';
        return strcasecmp((string) $xhr, 'XMLHttpRequest') === 0;
    }
}
