import { Heading, Section, Text } from '@react-email/components';
import * as React from 'react';
import { getEmailDictionary } from '@markless/shared/src/emails/dictionary';
import { formatEmailTemplate } from '@markless/shared/src/emails/format-email-template';
import { BRAND_CONFIG } from '@markless/shared/src/lib/config/brand';
import type { Locale } from '@markless/shared/src/i18n/types';
import { getWebBaseUrl } from '@markless/shared/src/lib/config/urls';
import { EmailFooter } from './components/email-footer';
import { EmailHeader } from './components/email-header';
import { EmailLayout } from './components/email-layout';
import { emailColors } from './email-theme';

export interface OtpCodeEmailProps {
    code: string;
    userEmail: string;
    appUrl?: string;
    locale?: Locale;
    brandName?: string;
}

export function OtpCodeEmail({
    code,
    userEmail,
    appUrl = getWebBaseUrl(),
    locale = 'en',
    brandName = BRAND_CONFIG.primaryName,
}: OtpCodeEmailProps) {
    const copy = getEmailDictionary(locale).otpCode;
    const withBrand = (template: string) =>
        formatEmailTemplate(template, { brandName, code });

    return (
        <EmailLayout preview={withBrand(copy.preview)}>
            <EmailHeader appUrl={appUrl} locale={locale} brandName={brandName} />

            <Section style={styles.content}>
                <Heading style={styles.title}>{copy.title}</Heading>

                <Text style={styles.text}>
                    {withBrand(copy.requestPrefix)}
                    <strong>{userEmail}</strong>
                    {copy.requestSuffix}
                </Text>

                <Section style={styles.codeBox}>
                    <Text style={styles.code}>{code}</Text>
                </Section>

                <Text style={styles.smallText}>
                    {copy.expiryPrefix} <strong>{copy.expiryDuration}</strong>
                    {copy.expirySuffix}
                </Text>

                <Text style={styles.footerText}>{copy.ignoreNotice}</Text>
            </Section>

            <EmailFooter appUrl={appUrl} locale={locale} brandName={brandName} />
        </EmailLayout>
    );
}

const styles = {
    content: {
        backgroundColor: emailColors.background,
        borderRadius: '16px',
        padding: '40px',
        border: `1px solid ${emailColors.border}`,
    },
    title: {
        fontSize: '24px',
        fontWeight: 700,
        color: emailColors.foreground,
        margin: '0 0 16px 0',
        textAlign: 'center' as const,
    },
    text: {
        fontSize: '16px',
        lineHeight: '1.6',
        color: emailColors.muted,
        margin: '0 0 24px 0',
    },
    codeBox: {
        borderRadius: '12px',
        border: `1px solid ${emailColors.border}`,
        padding: '8px 0',
        margin: '0 0 24px 0',
    },
    code: {
        fontSize: '36px',
        fontWeight: 700,
        letterSpacing: '10px',
        color: emailColors.foreground,
        textAlign: 'center' as const,
        margin: '12px 0',
    },
    smallText: {
        fontSize: '14px',
        color: emailColors.muted,
        textAlign: 'center' as const,
        margin: '0 0 24px 0',
    },
    footerText: {
        fontSize: '14px',
        color: emailColors.muted,
        margin: '24px 0 0 0',
    },
};

OtpCodeEmail.PreviewProps = {
    code: '482910',
    userEmail: 'user@example.com',
} as OtpCodeEmailProps;

export default OtpCodeEmail;
