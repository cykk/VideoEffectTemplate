const DATABASE_NAME = "video-extension-drafts";
const STORE_NAME = "drafts";
const DRAFT_KEY = "pending";
const DRAFT_TTL_MS = 30 * 60 * 1000;

export type VideoExtensionDraft = {
  file: File;
  modelSlug: string;
  extensionSeconds: number;
  resolution: string;
  aspectRatio: string;
  prompt: string;
  publicVisibility: boolean;
  requestKey: string;
  expiresAt: number;
};

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the video draft store"));
  });
}

export async function saveVideoExtensionDraft(
  draft: Omit<VideoExtensionDraft, "expiresAt">,
): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(
        { ...draft, expiresAt: Date.now() + DRAFT_TTL_MS } satisfies VideoExtensionDraft,
        DRAFT_KEY,
      );
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save the video draft"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not save the video draft"));
    });
  } finally {
    database.close();
  }
}

export async function readVideoExtensionDraft(): Promise<VideoExtensionDraft | null> {
  const database = await openDraftDatabase();
  try {
    const draft = await new Promise<VideoExtensionDraft | undefined>((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(DRAFT_KEY);
      request.onsuccess = () => resolve(request.result as VideoExtensionDraft | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read the video draft"));
    });
    if (!draft) return null;
    if (draft.expiresAt <= Date.now() || !(draft.file instanceof File)) {
      await deleteVideoExtensionDraft();
      return null;
    }
    return draft;
  } finally {
    database.close();
  }
}

export async function deleteVideoExtensionDraft(): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(DRAFT_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete the video draft"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not delete the video draft"));
    });
  } finally {
    database.close();
  }
}
