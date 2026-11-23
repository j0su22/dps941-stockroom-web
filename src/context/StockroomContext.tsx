"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { collection, onSnapshot, doc } from "firebase/firestore";
import { authService } from "@/services/authService";
import { firebaseServices } from "@/services/firebase";
import { inventoryService } from "@/services/inventoryService";
import { errorMessage } from "@/domain/validation";
import type { Database, User } from "@/types/models";
const empty: Database = {
  version: 1,
  equipment: [],
  projects: [],
  assignments: [],
  movements: [],
};
type State = {
  user: User | null;
  ready: boolean;
  db: Database;
  users: User[];
  loaded: boolean;
  error: string;
};
const Context = createContext<State | null>(null);
export function StockroomProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [db, setDb] = useState(empty),
    [users, setUsers] = useState<User[]>([]),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    try {
      return authService.observe(
        (u) => {
          setUser(u);
          setDb(empty);
          setUsers([]);
          setLoaded(false);
          setReady(true);
          setError("");
        },
        (e) => {
          setUser(null);
          setError(errorMessage(e));
          setReady(true);
        },
      );
    } catch (e) {
      queueMicrotask(() => {
        setError(errorMessage(e));
        setReady(true);
      });
    }
  }, []);
  const uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    const { db: fire } = firebaseServices();
    const stops = [
      inventoryService.subscribe(
        (d) => {
          setDb(d);
          setLoaded(true);
        },
        (e) => {
          setError(errorMessage(e));
          setLoaded(false);
        },
      ),
      onSnapshot(
        collection(fire, "users"),
        (s) => setUsers(s.docs.map((d) => d.data() as User)),
        (e) => setError(errorMessage(e)),
      ),
      onSnapshot(
        doc(fire, "users", uid),
        (s) => {
          if (!s.exists() || !s.data().active) {
            void authService.logout().catch((e) => setError(errorMessage(e)));
            setError("Cuenta inactiva. Contacta a administración.");
          } else setUser(s.data() as User);
        },
        (e) => setError(errorMessage(e)),
      ),
    ];
    return () => stops.forEach((stop) => stop());
  }, [uid]);
  return (
    <Context.Provider value={{ user, ready, db, users, loaded, error }}>
      {children}
    </Context.Provider>
  );
}
export function useStockroom() {
  const state = useContext(Context);
  if (!state) throw new Error("StockroomProvider requerido.");
  return state;
}
