import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Layout from './components/Layout';
import Home from './pages/Home';
import ToolView from './pages/ToolView';
import BootLoader from './components/BootLoader';
import HubPage from './pages/HubPage';

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route 
          path="/" 
          element={
            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, filter: 'blur(5px)', transition: { duration: 0.2 } }}
              transition={{ duration: 0.4 }}
              className="h-full"
            >
              <Home />
            </motion.div>
          } 
        />
        <Route 
          path="/tools/:id" 
          element={
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="h-full"
            >
              <ToolView />
            </motion.div>
          } 
        />
        <Route
          path="/scan"
          element={
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <HubPage tab="scan" />
            </motion.div>
          }
        />
        <Route
          path="/convert"
          element={
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <HubPage tab="convert" />
            </motion.div>
          }
        />
        <Route
          path="/files"
          element={
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <HubPage tab="files" />
            </motion.div>
          }
        />
        <Route
          path="/more"
          element={
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <HubPage tab="more" />
            </motion.div>
          }
        />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  return (
    <BrowserRouter>
      <BootLoader>
        <Layout>
          <AnimatedRoutes />
        </Layout>
      </BootLoader>
    </BrowserRouter>
  );
}

export default App;
