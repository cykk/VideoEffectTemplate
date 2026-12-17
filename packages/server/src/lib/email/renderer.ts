import { render } from '@react-email/render';
import { OtpCodeEmail } from '@markless/shared/src/emails/otp-code';
import type { Locale } from '@markless/shared/src/i18n/types';

export async function renderOtpCodeEmail(
    email: string,
    code: string,
    locale: Locale = 'en',
    brandName?: string,
): Promise<{ html: string; text: string }> {
    const component = OtpCodeEmail({
        code,
        userEmail: email,
        locale,
        brandName,
    });

    const html = await render(component, {
        pretty: false,
    });

    const text = await render(component, {
        plainText: true,
    });

    return { html, text };
}
