import { CONTACT_LIMITS, validateContact } from '../contactForm';

const good = { name: 'Sara', email: 'sara@example.com', message: 'A question about the app.' };

describe('validateContact', () => {
  it('accepts a complete form', () => {
    expect(validateContact(good)).toEqual({});
  });

  it('asks for a name, ignoring spaces', () => {
    expect(validateContact({ ...good, name: '   ' }).name).toBe('Please enter your name.');
  });

  it('asks for an email, and rejects one that is not an address', () => {
    expect(validateContact({ ...good, email: '' }).email).toMatch(/enter your email/);
    expect(validateContact({ ...good, email: 'sara@' }).email).toMatch(/doesn’t look right/);
    expect(validateContact({ ...good, email: 'sa ra@example.com' }).email).toMatch(/doesn’t look right/);
  });

  it('trims the email before checking it', () => {
    expect(validateContact({ ...good, email: '  sara@example.com ' })).toEqual({});
  });

  it('wants a message of at least 10 characters (the site rejects shorter)', () => {
    expect(CONTACT_LIMITS.minMessage).toBe(10);
    expect(validateContact({ ...good, message: 'too short' }).message).toMatch(/at least 10/);
    expect(validateContact({ ...good, message: 'exactly 10' })).toEqual({});
  });

  it('reports every problem at once', () => {
    expect(Object.keys(validateContact({ name: '', email: '', message: '' })).sort()).toEqual(['email', 'message', 'name']);
  });
});
