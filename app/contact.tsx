import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  AccessibilityInfo,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { sendContact } from '../src/api/client';
import { appVersion } from '../src/lib/appVersion';
import { CONTACT_LIMITS, keyboardBehavior, validateContact, type ContactErrors } from '../src/lib/contactForm';
import { FEEDBACK_EMAIL, feedbackUrl } from '../src/lib/links';
import { useTheme } from '../src/theme/useTheme';

type Status = 'editing' | 'sending' | 'sent';

interface FieldProps extends Pick<TextInputProps, 'autoCapitalize' | 'autoComplete' | 'keyboardType' | 'textContentType' | 'returnKeyType' | 'onSubmitEditing' | 'blurOnSubmit'> {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  maxLength: number;
  multiline?: boolean;
  hint?: string;
  inputRef?: React.RefObject<TextInputInstance | null>;
  testID: string;
}

function Field({ label, value, onChangeText, error, maxLength, multiline, hint, inputRef, testID, ...input }: FieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        ref={inputRef}
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline={multiline}
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          multiline ? styles.multiline : null,
          {
            color: theme.text,
            backgroundColor: theme.bgElevated,
            borderColor: error ? theme.error : theme.borderStrong,
          },
        ]}
        {...input}
      />
      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { color: theme.error }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: theme.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export default function Contact() {
  const theme = useTheme();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('editing');
  const nameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const messageRef = useRef<TextInputInstance>(null);
  // A ref, not state: two quick taps can both run before a re-render shows 'sending'.
  const sendingRef = useRef(false);

  useEffect(() => {
    if (status === 'sent') AccessibilityInfo.announceForAccessibility('Message sent');
  }, [status]);

  const screen = (
    <Stack.Screen
      options={{
        headerShown: true,
        title: 'Contact us',
        // The root Stack hides the header for the tabs screen, so iOS falls back to
        // the route-group name "(tabs)" as the back label. Name it explicitly.
        headerBackTitle: 'Back',
        headerTintColor: theme.text,
        headerStyle: { backgroundColor: theme.bgElevated },
        headerShadowVisible: false,
      }}
    />
  );

  const submit = async () => {
    if (sendingRef.current) return;
    const found = validateContact({ name, email, message });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Take a screen-reader or keyboard user to the first thing to fix.
      (found.name ? nameRef : found.email ? emailRef : messageRef).current?.focus();
      return;
    }
    sendingRef.current = true;
    setFailure(null);
    setStatus('sending');
    const result = await sendContact({ name, email, message, appVersion: appVersion() });
    sendingRef.current = false;
    if (result.ok) {
      setStatus('sent');
    } else {
      setFailure(result.message);
      setStatus('editing');
    }
  };

  const emailInstead = () => {
    Linking.openURL(feedbackUrl(appVersion())).catch(() => undefined);
  };

  // Clears a field's error as soon as the person edits that field.
  const edit = (field: keyof ContactErrors, set: (v: string) => void) => (v: string) => {
    set(v);
    setFailure(null);
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  if (status === 'sent') {
    return (
      <View style={[styles.root, styles.done, { backgroundColor: theme.bg }]}>
        {screen}
        <Ionicons name="checkmark-circle" size={56} color={theme.success} />
        <Text accessibilityRole="header" style={[styles.doneTitle, { color: theme.text }]}>
          Message sent
        </Text>
        <Text style={[styles.doneBody, { color: theme.textSecondary }]}>
          Thanks, we’ll reply to {email.trim()}.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done"
          onPress={() => router.back()}
          style={[styles.send, { backgroundColor: theme.primary, borderColor: theme.onAccent }]}
        >
          <Text style={[styles.sendText, { color: theme.onAccent }]}>Done</Text>
        </Pressable>
      </View>
    );
  }

  const sending = status === 'sending';
  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.bg }]}
      // iOS: the ScrollView insets itself for the keyboard (KeyboardAvoidingView mis-measures under a native header).
      behavior={keyboardBehavior(Platform.OS)}
    >
      {screen}
      <ScrollView testID="contact-scroll" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          A question, a place we should know about, or something not working? Write to us and we’ll reply by email.
        </Text>
        <Field
          testID="contact-name"
          inputRef={nameRef}
          label="Name"
          value={name}
          onChangeText={edit('name', setName)}
          error={errors.name}
          maxLength={CONTACT_LIMITS.name}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => emailRef.current?.focus()}
        />
        <Field
          testID="contact-email"
          inputRef={emailRef}
          label="Email"
          value={email}
          onChangeText={edit('email', setEmail)}
          error={errors.email}
          maxLength={CONTACT_LIMITS.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => messageRef.current?.focus()}
        />
        <Field
          testID="contact-message"
          inputRef={messageRef}
          label="Message"
          value={message}
          onChangeText={edit('message', setMessage)}
          error={errors.message}
          maxLength={CONTACT_LIMITS.message}
          multiline
          hint={`${message.length}/${CONTACT_LIMITS.message}`}
        />
        {failure ? (
          <View style={styles.field}>
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { color: theme.error }]}>
              {failure}
            </Text>
            <Pressable accessibilityRole="link" accessibilityLabel={`Email ${FEEDBACK_EMAIL} instead`} onPress={emailInstead} style={styles.link}>
              <Text style={[styles.linkText, { color: theme.primaryDeep }]}>{`Email ${FEEDBACK_EMAIL} instead`}</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{ disabled: sending, busy: sending }}
          disabled={sending}
          onPress={() => void submit()}
          style={[styles.send, { backgroundColor: theme.primary, borderColor: theme.onAccent, opacity: sending ? 0.7 : 1 }]}
        >
          {sending ? <ActivityIndicator color={theme.onAccent} /> : <Ionicons name="send" size={18} color={theme.onAccent} />}
          <Text style={[styles.sendText, { color: theme.onAccent }]}>{sending ? 'Sending' : 'Send message'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  intro: { fontSize: 15, lineHeight: 22 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '700' },
  input: { minHeight: 48, borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  multiline: { minHeight: 140, textAlignVertical: 'top' },
  hint: { fontSize: 12, textAlign: 'right' },
  error: { fontSize: 13, fontWeight: '600' },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  send: {
    minHeight: 48,
    borderWidth: 2,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  sendText: { fontSize: 15, fontWeight: '700' },
  done: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  doneTitle: { fontSize: 24, fontWeight: '800' },
  doneBody: { fontSize: 15, textAlign: 'center', marginBottom: 12 },
});
