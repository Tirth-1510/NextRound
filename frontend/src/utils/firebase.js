import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "nextround-e6aef.firebaseapp.com",
  projectId: "nextround-e6aef",
  storageBucket: "nextround-e6aef.firebasestorage.app",
  messagingSenderId: "583871496975",
  appId: "1:583871496975:web:a3f3c5bc88eec3cc42747a"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export {auth, provider}