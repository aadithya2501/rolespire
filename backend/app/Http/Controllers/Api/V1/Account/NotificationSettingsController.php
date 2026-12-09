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

        $user->notification_settings = array_merge($user->notification_settings ?? [], array_map('boolval', array_intersect_key($data, array_flip($types))));
        $user->save();

        return response()->json(['data' => self::present($user)]);
    }

    /**
     * GET|POST /email/unsubscribe/{user}/{type}?signature= (signed, no sign-in).
     * GET: the link in the email — turns it off and shows the app's confirmation.
     * POST: mail apps' own "Unsubscribe" button (RFC 8058 one-click).
     */
    public function unsubscribe(Request $request, User $user, NotificationType $type): RedirectResponse|Response
    {
        $user->notification_settings = array_merge($user->notification_settings ?? [], [$type->value => false]);
        $user->save();

        if ($request->isMethod('post')) {
            return response()->noContent();
        }

        return redirect()->away(config('app.frontend_url').'/email/unsubscribed?'.http_build_query(['type' => $type->label()]));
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
