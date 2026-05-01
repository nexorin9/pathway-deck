import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import { ToastContainer } from './components/Toast';
import { useAppContext } from './context/AppContext';
import HomePage from './pages/HomePage';
import BuilderPage from './pages/BuilderPage';
import DeckListPage from './pages/DeckListPage';
import './App.css';

function App() {
  const { toasts, removeToast } = useAppContext();

  return (
    <div className="app">
      <Navbar />
      <main className="app__main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/builder" element={<BuilderPage />} />
          <Route path="/decks" element={<DeckListPage />} />
        </Routes>
      </main>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}

export default App;
