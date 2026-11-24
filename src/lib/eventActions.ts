import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { eventFields, OPTIONAL_EVENT_FIELDS, type EventInput } from './events';

/** Admin: add an event, or replace every field of an existing one. */
export async function saveEvent(id: string | null, input: EventInput): Promise<void> {
  const fields = eventFields(input);
  if (id == null) {
    await addDoc(collection(db, 'events'), { ...fields, createdAt: serverTimestamp() });
    return;
  }
  const cleared = Object.fromEntries(
    OPTIONAL_EVENT_FIELDS.filter((key) => !(key in fields)).map((key) => [key, deleteField()]),
  );
  await updateDoc(doc(db, 'events', id), { ...fields, ...cleared });
}

/** Admin: show or hide an event on the website without editing it. */
export async function setEventPublished(id: string, published: boolean): Promise<void> {
  await updateDoc(doc(db, 'events', id), { published });
}

/** Admin: remove an event for good. */
export async function deleteEvent(id: string): Promise<void> {
  await deleteDoc(doc(db, 'events', id));
}
