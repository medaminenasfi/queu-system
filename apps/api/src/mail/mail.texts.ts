import type { Locale } from '@dowr/shared';

export type MailKind = 'reset' | 'invite' | 'added';
type Text = { subject: string; body: string; action: string; footer: string };

export const MAIL_TEXTS: Record<Locale, Record<MailKind, Text>> = {
  fr: {
    reset: {
      subject: 'Réinitialiser votre mot de passe Dowr',
      body: 'Vous avez demandé un nouveau mot de passe. Ce lien est valable 1 heure.',
      action: 'Choisir un mot de passe',
      footer: "Si vous n'avez rien demandé, ignorez cet email.",
    },
    invite: {
      subject: '{business} vous invite sur Dowr',
      body: '{business} vous a ajouté à son équipe sur Dowr. Choisissez un mot de passe pour commencer. Ce lien est valable 7 jours.',
      action: 'Rejoindre l’équipe',
      footer: 'Si vous ne connaissez pas cette entreprise, ignorez cet email.',
    },
    added: {
      subject: '{business} vous a ajouté sur Dowr',
      body: '{business} vous a ajouté à son équipe. Connectez-vous avec votre compte habituel.',
      action: 'Ouvrir Dowr',
      footer: 'Si vous ne connaissez pas cette entreprise, ignorez cet email.',
    },
  },
  ar: {
    reset: {
      subject: 'إعادة تعيين كلمة المرور في Dowr',
      body: 'لقد طلبت كلمة مرور جديدة. هذا الرابط صالح لمدة ساعة واحدة.',
      action: 'اختيار كلمة مرور',
      footer: 'إذا لم تطلب ذلك، تجاهل هذه الرسالة.',
    },
    invite: {
      subject: '{business} يدعوك إلى Dowr',
      body: 'أضافك {business} إلى فريقه في Dowr. اختر كلمة مرور للبدء. هذا الرابط صالح لمدة 7 أيام.',
      action: 'الانضمام إلى الفريق',
      footer: 'إذا كنت لا تعرف هذه المؤسسة، تجاهل هذه الرسالة.',
    },
    added: {
      subject: 'أضافك {business} في Dowr',
      body: 'أضافك {business} إلى فريقه. سجّل الدخول بحسابك المعتاد.',
      action: 'فتح Dowr',
      footer: 'إذا كنت لا تعرف هذه المؤسسة، تجاهل هذه الرسالة.',
    },
  },
  en: {
    reset: {
      subject: 'Reset your Dowr password',
      body: 'You asked for a new password. This link is valid for 1 hour.',
      action: 'Choose a password',
      footer: "If you didn't ask for this, ignore this email.",
    },
    invite: {
      subject: '{business} invites you to Dowr',
      body: '{business} added you to its team on Dowr. Choose a password to get started. This link is valid for 7 days.',
      action: 'Join the team',
      footer: "If you don't know this business, ignore this email.",
    },
    added: {
      subject: '{business} added you on Dowr',
      body: '{business} added you to its team. Log in with your usual account.',
      action: 'Open Dowr',
      footer: "If you don't know this business, ignore this email.",
    },
  },
};
