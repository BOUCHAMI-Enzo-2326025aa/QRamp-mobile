// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAWewHgpkZkWoiAEVOvnCmHlkHhfzZtKFw",
  authDomain: "qramp-mobile.firebaseapp.com",
  projectId: "qramp-mobile",
  storageBucket: "qramp-mobile.firebasestorage.app",
  messagingSenderId: "432167790220",
  appId: "1:432167790220:web:620461b105eac180b3bda9",
  measurementId: "G-WQLJ1WB1GJ",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
