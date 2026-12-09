<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Account;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Which optional emails someone gets, and the one-click "stop these emails" link. */
final class NotificationSettingsController extends Controller
{
    /** GET /account/notifications */
    public function show(Request $request): JsonResponse
    {
        return response()->json(['data' => self::present($request->user())]);
    }

    /** PUT /account/notifications { "<type>": bool, ... } — only types for this person's role. */
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $types = array_map(fn (NotificationType $type) => $type->value, NotificationType::forRole($user->role));

        // Keys for other roles' emails (or unknown ones) are ignored.
        $data = $request->validate(collect($types)->mapWithKeys(fn ($type) => [$type => ['sometimes', 'boolean']])->all());

        $user = self::change($user, array_map('boolval', array_intersect_key($data, array_flip($types))));

        return response()->json(['data' => self::present($user)]);
    }

    /**
     * GET|POST /email/unsubscribe/{user}/{type}?signature= (signed, no sign-in).
     *
     * GET is the link in the email. It changes nothing: corporate link
     * scanners open every link, which would unsubscribe people who never
     * clicked. It sends them to the app's page, which asks and then POSTs.
     * POST turns the email off: that page, and mail apps' own "Unsubscribe"
     * button (RFC 8058 one-click).
     */
    public function unsubscribe(Request $request, User $user, NotificationType $type): RedirectResponse|Response
    {
        if ($request->isMethod('get')) {
            return redirect()->away(config('app.frontend_url').'/email/unsubscribe?'.http_build_query([
                'user' => $user->id,
                'type' => $type->value,
                'label' => $type->label(),
                'signature' => $request->query('signature'),
            ]));
        }

        self::change($user, [$type->value => false]);

        return response()->noContent();
    }

    /**
     * Applies changes to the stored choices on the row as it is now (locked),
     * so two quick changes, or a change and an unsubscribe, don't undo each other.
     *
     * @param  array<string, bool>  $changes
     */
    private static function change(User $user, array $changes): User
    {
        return DB::transaction(function () use ($user, $changes): User {
            $current = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $current->notification_settings = array_merge($current->notification_settings ?? [], $changes);
            $current->save();

            return $current;
        });
    }

    /** @return list<array{type: string, label: string, description: string, enabled: bool}> */
    private static function present(User $user): array
    {
        return array_map(fn (NotificationType $type) => [
            'type' => $type->value,
            'label' => $type->label(),
            'description' => $type->description(),
            'enabled' => $user->wantsEmail($type),
        ], NotificationType::forRole($user->role));
    }
}
