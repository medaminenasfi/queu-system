// Sends one error to Sentry, to check that error tracking works.
import * as Sentry from '@sentry/node';
import { startSentry } from '../sentry.js';

if (!process.env.SENTRY_DSN) throw new Error('SENTRY_DSN is empty');
startSentry();
Sentry.captureException(new Error('Dowr test error'));
console.log((await Sentry.flush(5000)) ? 'Sent' : 'Not sent');
