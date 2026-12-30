<?php

declare(strict_types=1);

require __DIR__ . '/app/bootstrap.php';

$router = new Router();

$router->get('/login', [new AuthController(), 'showLogin']);
$router->post('/login', [new AuthController(), 'login']);
$router->post('/logout', [new AuthController(), 'logout']);

$router->get('/', static function (): void {
    Auth::requireLogin();
    redirect('/today');
});

$router->get('/today', [new TodayController(), 'index']);

$goals = new GoalsController();
$router->get('/goals', [$goals, 'index']);
$router->post('/goals', [$goals, 'store']);
$router->post('/goals/years', [$goals, 'addYear']);
$router->post('/goals/years/{year}/delete', [$goals, 'destroyYear']);
$router->get('/goals/{id}', [$goals, 'show']);
$router->post('/goals/{id}', [$goals, 'update']);
$router->post('/goals/{id}/delete', [$goals, 'destroy']);
$router->post('/goals/{id}/progress', [$goals, 'progress']);
$router->post('/goals/{id}/months', [$goals, 'toggleMonth']);
$router->post('/goals/{id}/binary', [$goals, 'toggleBinary']);
$router->post('/goals/{id}/units', [$goals, 'quantity']);

$books = new BooksController();
$router->get('/books', [$books, 'index']);
$router->post('/books', [$books, 'store']);
$router->post('/books/target', [$books, 'target']);
$router->post('/books/{id}', [$books, 'update']);
$router->post('/books/{id}/delete', [$books, 'destroy']);

$habits = new HabitsController();
$router->get('/habits', [$habits, 'index']);
$router->post('/habits', [$habits, 'store']);
$router->post('/habits/reorder', [$habits, 'reorder']);
$router->post('/habits/log', [$habits, 'log']);
$router->post('/habits/{id}/archive', [$habits, 'archive']);
$router->post('/habits/{id}/delete', [$habits, 'destroy']);
$router->post('/habits/{id}/log', [$habits, 'log']);
$router->post('/habits/{id}/months', [$habits, 'toggleMonth']);
$router->post('/habits/{id}/units', [$habits, 'bumpUnits']);
$router->post('/habits/{id}/qty', [$habits, 'addQty']);
$router->post('/habits/{id}', [$habits, 'update']);
$router->get('/habits-laborales', [$habits, 'workIndex']);
$router->post('/habits-laborales', [$habits, 'storeWork']);
$router->post('/habits-laborales/reorder', [$habits, 'reorderWork']);
$router->post('/habits-laborales/tags', [$habits, 'storeWorkTag']);
$router->post('/habits-laborales/tags/{id}', [$habits, 'updateWorkTag']);
$router->post('/habits-laborales/tags/{id}/delete', [$habits, 'destroyWorkTag']);
$router->post('/today/vacation', [$habits, 'toggleVacation']);

$metrics = new MetricsController();
$router->get('/metrics', [$metrics, 'index']);
$router->get('/api/metrics/goals', [$metrics, 'apiGoals']);
$router->get('/api/metrics/habits', [$metrics, 'apiHabits']);
$router->get('/api/metrics/consolidated', [$metrics, 'apiConsolidated']);

$reviews = new ReviewsController();
$router->get('/reviews', [$reviews, 'index']);
$router->post('/reviews', [$reviews, 'store']);

$router->get('/horizon', [new HorizonController(), 'index']);
$horizon = new HorizonController();
$router->post('/horizon', [$horizon, 'store']);
$router->post('/horizon/{id}', [$horizon, 'update']);
$router->post('/horizon/{id}/delete', [$horizon, 'destroy']);

$weekly = new WeeklyPlanController();
$router->get('/weekly', [$weekly, 'index']);
$router->post('/weekly', [$weekly, 'store']);
$router->post('/weekly/reorder', [$weekly, 'reorder']);
$router->post('/weekly/tags', [$weekly, 'storeTag']);
$router->post('/weekly/tags/{id}', [$weekly, 'updateTag']);
$router->post('/weekly/tags/{id}/delete', [$weekly, 'destroyTag']);
$router->post('/weekly/steps/{id}/toggle', [$weekly, 'toggleStep']);
$router->post('/weekly/steps/{id}/delete', [$weekly, 'deleteStep']);
$router->post('/weekly/{id}', [$weekly, 'update']);
$router->post('/weekly/{id}/delete', [$weekly, 'destroy']);
$router->post('/weekly/{id}/toggle', [$weekly, 'toggle']);
$router->post('/weekly/{id}/image', [$weekly, 'image']);
$router->post('/weekly/{id}/steps', [$weekly, 'addStep']);

$horario = new ScheduleController();
$router->get('/horario', [$horario, 'index']);
$router->post('/horario', [$horario, 'store']);
$router->post('/horario/{id}/delete', [$horario, 'destroy']);
$router->post('/horario/{id}', [$horario, 'update']);

$sports = new SportsController();
$router->get('/deportes', [$sports, 'index']);
$router->post('/deportes/body', [$sports, 'saveBody']);
$router->post('/deportes/routine', [$sports, 'setRoutine']);
$router->post('/deportes/exercises', [$sports, 'storeExercise']);
$router->post('/deportes/exercises/reorder', [$sports, 'reorderExercises']);
$router->post('/deportes/exercises/{id}/reps', [$sports, 'updateExerciseReps']);
$router->post('/deportes/exercises/{id}/rename', [$sports, 'renameExercise']);
$router->post('/deportes/exercises/{id}/toggle', [$sports, 'toggleExercise']);
$router->post('/deportes/exercises/{id}/delete', [$sports, 'destroyExercise']);
$router->post('/deportes', [$sports, 'store']);
$router->post('/deportes/{id}/log', [$sports, 'log']);
$router->post('/deportes/{id}/delete', [$sports, 'destroy']);

$rules = new RulesController();
$router->get('/rules', [$rules, 'index']);
$router->post('/rules', [$rules, 'storeRule']);
$router->post('/rules/categories', [$rules, 'storeCategory']);
$router->post('/rules/categories/{id}', [$rules, 'updateCategory']);
$router->post('/rules/categories/{id}/delete', [$rules, 'destroyCategory']);
$router->post('/rules/{id}', [$rules, 'updateRule']);
$router->post('/rules/{id}/delete', [$rules, 'destroyRule']);

$milestones = new MilestonesController();
$router->get('/milestones', [$milestones, 'index']);
$router->post('/milestones', [$milestones, 'store']);
$router->post('/milestones/{id}', [$milestones, 'update']);
$router->post('/milestones/{id}/complete', [$milestones, 'complete']);
$router->post('/milestones/{id}/reopen', [$milestones, 'reopen']);
$router->post('/milestones/{id}/delete', [$milestones, 'destroy']);

$weeklyReport = new WeeklyReportController();
$router->get('/informe-semanal', [$weeklyReport, 'index']);
$router->get('/informe-semanal/pdf', [$weeklyReport, 'pdf']);

$friends = new FriendsController();
$router->get('/friends', [$friends, 'index']);
$router->post('/friends', [$friends, 'store']);
$router->post('/friends/{id}', [$friends, 'update']);
$router->post('/friends/{id}/delete', [$friends, 'destroy']);

$router->get('/archive', [new ArchiveController(), 'index']);

$settings = new SettingsController();
$router->get('/settings', [$settings, 'index']);
$router->post('/settings/profile', [$settings, 'updateProfile']);
$router->post('/settings/password', [$settings, 'updatePassword']);
$router->post('/settings/theme', [$settings, 'updateTheme']);
$router->post('/settings/areas', [$settings, 'updateAreas']);
$router->post('/settings/areas/{id}/delete', [$settings, 'destroyArea']);

$method = request_method();
$uri = $_SERVER['REQUEST_URI'] ?? '/';
$router->dispatch($method, $uri);
