import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { GameReview } from '../types/catalog';

const LOCAL_REVIEWS_KEY = 'catalogo_reviews_v1';
const LOCAL_REVIEWS_EVENT = 'catalogo:local-reviews-updated';

function normalizeReview(id: string, raw: Record<string, unknown>): GameReview {
  const rawRating = Number(raw.rating);
  const rating = Number.isFinite(rawRating)
    ? Math.min(5, Math.max(1, Math.round(rawRating)))
    : 5;

  return {
    id,
    gameId: typeof raw.gameId === 'string' ? raw.gameId : '',
    author: typeof raw.author === 'string' ? raw.author : 'Comprador',
    rating,
    comment: typeof raw.comment === 'string' ? raw.comment : '',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
}

function readLocalReviews(): GameReview[] {
  try {
    const raw = localStorage.getItem(LOCAL_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        normalizeReview(
          String((item as Record<string, unknown>).id ?? crypto.randomUUID()),
          item as Record<string, unknown>
        )
      )
      .filter((r) => Boolean(r.gameId) && Boolean(r.comment))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

function writeLocalReviews(reviews: GameReview[]): void {
  localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(reviews));
  window.dispatchEvent(new CustomEvent(LOCAL_REVIEWS_EVENT));
}

export function subscribeReviews(
  onChange: (reviews: GameReview[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const reviews = snapshot.docs.map((docSnap) =>
          normalizeReview(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        onChange(reviews);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  onChange(readLocalReviews());

  const handleLocalChange = () => onChange(readLocalReviews());
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_REVIEWS_KEY) {
      onChange(readLocalReviews());
    }
  };

  window.addEventListener(LOCAL_REVIEWS_EVENT, handleLocalChange);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(LOCAL_REVIEWS_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export async function addGameReview(input: {
  gameId: string;
  author: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const gameId = input.gameId.trim();
  const author = input.author.trim();
  const comment = input.comment.trim();
  const rating = Math.round(input.rating);

  if (!gameId) {
    throw new Error('Juego inválido para reseña.');
  }
  if (author.length < 2 || author.length > 40) {
    throw new Error('Tu nombre o Gamertag debe tener entre 2 y 40 caracteres.');
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Selecciona una calificación entre 1 y 5 estrellas.');
  }
  if (comment.length < 5 || comment.length > 500) {
    throw new Error('Tu reseña debe tener entre 5 y 500 caracteres.');
  }

  const payload = {
    gameId,
    author,
    rating,
    comment,
    createdAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    await addDoc(collection(db, 'reviews'), payload);
    return;
  }

  const existing = readLocalReviews();
  const created: GameReview = {
    id: `review-${crypto.randomUUID()}`,
    ...payload,
  };
  writeLocalReviews([created, ...existing]);
}

export async function deleteGameReview(reviewId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'reviews', reviewId));
    return;
  }

  const existing = readLocalReviews();
  writeLocalReviews(existing.filter((r) => r.id !== reviewId));
}
