/** The Contact us form's rules: the same limits as the site's `src/lib/contact.ts`. Keep in sync by hand. */
export const CONTACT_LIMITS = { name: 100, email: 254, message: 2000, minMessage: 10 } as const;

// Same rule as the site: no comma, semicolon, angle bracket or quote (they would split a Reply-To).
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

export interface ContactFields {
  name: string;
  email: string;
  message: string;
}

export type ContactErrors = Partial<Record<keyof ContactFields, string>>;

/** Per-field messages; an empty object means the form can be sent. */
export function validateContact({ name, email, message }: ContactFields): ContactErrors {
  const errors: ContactErrors = {};
  if (!name.trim()) errors.name = 'Please enter your name.';
  else if (CONTROL.test(name.trim())) errors.name = 'Please keep your name on one line.';
  if (!email.trim()) errors.email = 'Please enter your email so we can reply.';
  else if (!EMAIL.test(email.trim())) errors.email = 'That email address doesn’t look right.';
  if (message.trim().length < CONTACT_LIMITS.minMessage) {
    errors.message = `Please write at least ${CONTACT_LIMITS.minMessage} characters.`;
  }
  return errors;
}

/** iOS: the form's ScrollView insets itself for the keyboard (KeyboardAvoidingView mis-measures under a native header). Android resizes the view. */
export function keyboardBehavior(os: string): 'height' | undefined {
  return os === 'ios' ? undefined : 'height';
}
