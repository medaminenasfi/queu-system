/** The queue this device shows in the console, remembered from one visit to the next. */
export const QUEUE_CHOICE = 'dowr.queue';

export const rememberQueue = (id: string) => localStorage.setItem(QUEUE_CHOICE, id);
