import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import * as client from '../../api/client';
import Contact from '../../../app/contact';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0', nativeBuildVersion: '3.1' }));
jest.mock('../../api/client', () => ({ sendContact: jest.fn() }));

const send = jest.mocked(client.sendContact);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});

async function fill(view: Awaited<ReturnType<typeof render>>, values: { name?: string; email?: string; message?: string }) {
  if (values.name !== undefined) await fireEvent.changeText(view.getByTestId('contact-name'), values.name);
  if (values.email !== undefined) await fireEvent.changeText(view.getByTestId('contact-email'), values.email);
  if (values.message !== undefined) await fireEvent.changeText(view.getByTestId('contact-message'), values.message);
}

const SEND = { name: 'Send message' };
const complete = { name: 'Sara', email: 'sara@example.com', message: 'Love the app, one question please.' };

describe('Contact screen', () => {
  it('has labelled Name, Email and Message fields and a Send button', async () => {
    const view = await render(<Contact />);
    expect(view.getByLabelText('Name')).toBeTruthy();
    expect(view.getByLabelText('Email')).toBeTruthy();
    expect(view.getByLabelText('Message')).toBeTruthy();
    expect(view.getByRole('button', SEND)).toBeTruthy();
  });

  it('lets the scroll view inset itself for the keyboard on iOS', async () => {
    const view = await render(<Contact />);
    expect(view.getByTestId('contact-scroll').props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('uses the email keyboard and no auto-capitalisation for the address', async () => {
    const view = await render(<Contact />);
    const email = view.getByTestId('contact-email');
    expect(email.props.keyboardType).toBe('email-address');
    expect(email.props.autoCapitalize).toBe('none');
  });

  it('sends nothing and names every problem when the form is empty', async () => {
    const view = await render(<Contact />);
    await fireEvent.press(view.getByRole('button', SEND));
    expect(send).not.toHaveBeenCalled();
    expect(view.getByText('Please enter your name.')).toBeTruthy();
    expect(view.getByText('Please enter your email so we can reply.')).toBeTruthy();
    expect(view.getByText(/at least 10 characters/)).toBeTruthy();
  });

  it('clears a field’s error as soon as it is edited', async () => {
    const view = await render(<Contact />);
    await fireEvent.press(view.getByRole('button', SEND));
    await fill(view, { name: 'Sara' });
    expect(view.queryByText('Please enter your name.')).toBeNull();
    expect(view.getByText('Please enter your email so we can reply.')).toBeTruthy();
  });

  it('shows how much of the message limit is used', async () => {
    const view = await render(<Contact />);
    await fill(view, { message: 'hello' });
    expect(view.getByText('5/2000')).toBeTruthy();
  });

  it('sends the form with the app version and then confirms, naming where the reply goes', async () => {
    send.mockResolvedValue({ ok: true });
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    expect(send).toHaveBeenCalledWith({ ...complete, appVersion: '1.0.0 (3.1)' });
    await waitFor(() => expect(view.getByText('Message sent')).toBeTruthy());
    expect(view.getByText(/we’ll reply to sara@example.com/)).toBeTruthy();
    expect(view.queryByLabelText('Message')).toBeNull();
  });

  it('Done leaves the screen', async () => {
    send.mockResolvedValue({ ok: true });
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    await fireEvent.press(await view.findByRole('button', { name: 'Done' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('ignores a second tap while the first is still sending', async () => {
    let release: (v: { ok: true }) => void = () => undefined;
    send.mockReturnValue(new Promise((r) => (release = r)));
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    const busy = view.getByRole('button', SEND);
    expect(busy.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(busy);
    expect(send).toHaveBeenCalledTimes(1);
    release({ ok: true });
    await waitFor(() => expect(view.getByText('Message sent')).toBeTruthy());
  });

  it('on failure keeps what was typed, says why, and offers the email address instead', async () => {
    send.mockResolvedValue({ ok: false, message: 'Couldn’t reach the server. Check your connection and try again.' });
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    await waitFor(() => expect(view.getByText(/Check your connection/)).toBeTruthy());
    expect(view.getByTestId('contact-message').props.value).toBe(complete.message);
    expect(view.getByTestId('contact-name').props.value).toBe(complete.name);
    await fireEvent.press(view.getByRole('link', { name: 'Email contact@abudhabifoodies.ae instead' }));
    const url = jest.mocked(Linking.openURL).mock.calls[0][0];
    expect(url.startsWith('mailto:contact@abudhabifoodies.ae?')).toBe(true);
    expect(decodeURIComponent(url)).toContain('App 1.0.0 (3.1)');
  });

  it('drops the failure message once the person edits the form', async () => {
    send.mockResolvedValue({ ok: false, message: 'Please try again.' });
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    await waitFor(() => expect(view.getByText('Please try again.')).toBeTruthy());
    await fill(view, { message: `${complete.message} More.` });
    expect(view.queryByText('Please try again.')).toBeNull();
  });

  it('can send again after a failure', async () => {
    send.mockResolvedValueOnce({ ok: false, message: 'Please try again.' }).mockResolvedValueOnce({ ok: true });
    const view = await render(<Contact />);
    await fill(view, complete);
    await fireEvent.press(view.getByRole('button', SEND));
    await waitFor(() => expect(view.getByText('Please try again.')).toBeTruthy());
    await fireEvent.press(view.getByRole('button', SEND));
    await waitFor(() => expect(view.getByText('Message sent')).toBeTruthy());
    expect(send).toHaveBeenCalledTimes(2);
  });
});
