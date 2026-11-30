import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { firebaseServices } from "./firebase";
export async function googleSignIn() {
  await signInWithPopup(firebaseServices().auth, new GoogleAuthProvider());
}
