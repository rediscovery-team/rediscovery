// 運動影片（管理員在 App 裡新增，存在 Firestore videos/）與管理員身分（admins/{uid}，只能在 Firebase Console 新增）
import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';
import type { Video } from './tools/elderMoves';

export function useVideos(): Video[] {
  const [list, setList] = useState<Video[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'videos'), orderBy('createdAt', 'desc')),
        (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Video) }))),
        () => setList([]),
      ),
    [],
  );
  return list;
}

export function useIsAdmin(uid: string): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    getDoc(doc(db, 'admins', uid)).then((s) => setAdmin(s.exists()), () => setAdmin(false));
  }, [uid]);
  return admin;
}

export function addVideo(uid: string, v: Video) {
  return addDoc(collection(db, 'videos'), {
    title: v.title, youtubeId: v.youtubeId, kind: v.kind, minutes: v.minutes, note: v.note ?? '', by: uid, createdAt: Date.now(),
  });
}

export function removeVideo(id: string) {
  return deleteDoc(doc(db, 'videos', id));
}
