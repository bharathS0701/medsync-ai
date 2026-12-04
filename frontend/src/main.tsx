import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ModeProvider } from './context/ModeContext'
import { LanguageProvider } from './context/LanguageContext'
import { AuthProvider } from './context/AuthContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ModeProvider>
      <LanguageProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </ModeProvider>
  </React.StrictMode>,
)
