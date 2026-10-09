import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth-path";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile } from "@/lib/social";
import { fetchSocialProviderProfile } from "@/lib/social-provider-profile";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: exchange, error } =
        await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        const session = exchange.session;
        const {
          data: { user: fetchedUser },
        } = await supabase.auth.getUser();

        let user = fetchedUser ?? session?.user ?? null;

        if (user) {
          try {
            // app_metadata.provider가 일반적인 "custom" 값이어도
            // 로그인 identity에서 실제 제공자 이름을 찾습니다.
            const providers = [
              user.app_metadata?.provider,
              ...(user.identities ?? []).map((identity) => identity.provider),
            ]
              .filter((value): value is string => typeof value === "string")
              .map((value) => value.toLowerCase());

            const provider =
              providers.find(
                (value) => value.includes("naver") || value.includes("kakao"),
              ) ?? "";

            const providerToken = session?.provider_token ?? null;

            console.info("[profile-check] oauth-callback", {
              provider: provider || "unknown",
              providerTokenPresent: Boolean(providerToken),
            });

            const providerProfile = providerToken
              ? await fetchSocialProviderProfile(provider, providerToken)
              : null;

            console.info("[profile-check] normalized-profile", {
              profileReceived: Boolean(providerProfile),
              hasName: Boolean(providerProfile?.name),
              hasNickname: Boolean(providerProfile?.nickname),
              hasImage: Boolean(providerProfile?.image),
            });

            if (
              providerProfile &&
              (providerProfile.name ||
                providerProfile.nickname ||
                providerProfile.image)
            ) {
              const metadata: Record<string, unknown> = {
                ...user.user_metadata,
              };

              if (providerProfile.name) {
                metadata.name = providerProfile.name;
              }
              if (providerProfile.nickname) {
                metadata.nickname = providerProfile.nickname;
              }
              if (providerProfile.name || providerProfile.nickname) {
                metadata.full_name =
                  providerProfile.name || providerProfile.nickname;
              }
              if (providerProfile.image) {
                metadata.avatar_url = providerProfile.image;
                metadata.picture = providerProfile.image;
              }

              const { data: updated, error: updateError } =
                await supabase.auth.updateUser({ data: metadata });

              console.info("[profile-check] metadata-update", {
                success: !updateError,
              });

              if (!updateError) {
                user = updated.user;
              }
            }

            await ensureProfile(user, providerProfile);

            console.info("[profile-check] app-profile-save", {
              attempted: true,
            });
          } catch (profileError) {
            // 에러 메시지에 개인정보나 토큰이 포함될 가능성을 줄이기 위해
            // 에러 종류만 기록합니다.
            console.error("[profile-check] profile-flow-failed", {
              errorType:
                profileError instanceof Error
                  ? profileError.name
                  : "unknown",
            });
          }
        }

        return NextResponse.redirect(
          new URL(
            safeNextPath(url.searchParams.get("next")),
            url.origin,
          ),
        );
      }

      console.error("[profile-check] code-exchange-failed", {
        errorType: error?.name ?? "unknown",
      });
    } catch (error) {
      console.error("[profile-check] callback-failed", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
    }
  }

  return NextResponse.redirect(new URL("/login?error=callback", url.origin));
}