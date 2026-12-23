/**
 * Shared Firebase v11 Modular SDK Initializer — Project: aaryogya-wellness
 * Works natively on GitHub Pages and Firebase Hosting (no build step required).
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAAtLan4j5OkQ6EfIhKybGGVew7XIaEZj8",
  authDomain: "aaryogya-wellness.firebaseapp.com",
  projectId: "aaryogya-wellness",
  storageBucket: "aaryogya-wellness.firebasestorage.app",
  messagingSenderId: "941234797100",
  appId: "1:941234797100:web:30011796b67af2eff92f89"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

export {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  writeBatch,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
};
