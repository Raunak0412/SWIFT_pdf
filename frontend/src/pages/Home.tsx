import { Link } from 'react-router-dom';
import { 
  FileImage, Combine, SplitSquareHorizontal, FileArchive, 
  Settings2, Focus, Scissors, Lock, Type
} from 'lucide-react';
import { motion } from 'framer-motion';

const topTools = [
  { id: 'image-to-pdf', name: 'Image to PDF', icon: FileImage, color: 'text-action', bg: 'bg-action/10' },
  { id: 'merge', name: 'Merge PDF', icon: Combine, color: 'text-primary', bg: 'bg-primary/10' },
  { id: 'split', name: 'Split PDF', icon: SplitSquareHorizontal, color: 'text-secondary', bg: 'bg-secondary/10' },
  { id: 'compress', name: 'Compress PDF', icon: FileArchive, color: 'text-amber', bg: 'bg-amber/10' },
];

const secondaryTools = [
  { id: 'rotate', name: 'Rotate', icon: Settings2, color: 'text-primary' },
  { id: 'scan', name: 'Scan PDF', icon: Focus, color: 'text-secondary' },
  { id: 'extract', name: 'Extract Text', icon: Type, color: 'text-amber' },
  { id: 'delete-pages', name: 'Delete Pages', icon: Scissors, color: 'text-action' },
  { id: 'protect', name: 'Protect', icon: Lock, color: 'text-success' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: "spring" as const, stiffness: 100, damping: 15 }
  }
};

export default function Home() {
  return (
    <div className="flex flex-col gap-10 pb-24 overflow-x-hidden pt-12 md:pt-24 px-4 min-h-screen relative">
      
      {/* Background Decorator Blobs specific to Home Hero */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-96 pointer-events-none z-0">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-10 left-1/4 w-64 h-64 bg-primary/30 rounded-full blur-[100px]"
        />
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.4, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute top-10 right-1/4 w-64 h-64 bg-secondary/20 rounded-full blur-[100px]"
        />
      </div>

      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="text-center z-10 space-y-6"
      >
        <h1 className="font-display font-bold text-5xl md:text-7xl tracking-tighter">
          All your PDF tools, <br className="hidden md:block"/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-action to-secondary inline-block">
            in three taps or less.
          </span>
        </h1>
        <p className="text-textSecondary md:text-lg max-w-xl mx-auto font-medium">
          The fastest, free, mobile-first PDF converter and editor. No installation needed.
        </p>
      </motion.header>

      {/* Main prominent Drag & Drop trigger */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, margin: "-50px" }}
        transition={{ duration: 0.6, delay: 0.3 }}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="mx-auto w-full max-w-xl z-10"
      >
        <Link to="/tools/merge" className="block glass-panel p-10 rounded-3xl border border-dashed border-primary/40 hover:border-primary/80 transition-colors text-center group relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">
            <Combine className="w-8 h-8 text-primary" />
          </div>
          <h2 className="font-display font-bold text-2xl mb-2 text-textPrimary group-hover:text-white transition-colors">Tap to upload files</h2>
          <p className="text-sm text-textSecondary">or drag and drop your files here (max 50MB)</p>
        </Link>
      </motion.div>

      {/* Top Tools Grid */}
      <motion.section 
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "100px" }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 px-2 max-w-5xl mx-auto w-full z-10"
      >
        {topTools.map(tool => (
          <motion.div key={tool.id} variants={itemVariants}>
            <Link 
              to={`/tools/${tool.id}`}
              className="glass-card flex flex-col items-center justify-center p-6 gap-4 hover:bg-[rgba(255,255,255,0.1)] transition-all h-full"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tool.bg}`}>
                <tool.icon className={`w-6 h-6 ${tool.color}`} />
              </div>
              <span className="font-display font-semibold text-sm">{tool.name}</span>
            </Link>
          </motion.div>
        ))}
      </motion.section>

      {/* Separator */}
      <motion.div 
        initial={{ opacity: 0, width: 0 }}
        whileInView={{ opacity: 0.2, width: "100px" }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
        className="mx-auto h-[1px] bg-gradient-to-r from-transparent via-textSecondary to-transparent my-4"
      />

      {/* Secondary Tools Grid */}
      <motion.section 
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 max-w-5xl mx-auto w-full px-2 z-10"
      >
        {secondaryTools.map(tool => (
          <motion.div key={tool.id} variants={itemVariants}>
            <Link 
              to={`/tools/${tool.id}`}
              className="flex items-center gap-3 p-3 rounded-xl bg-[rgba(255,255,255,0.03)] hover:bg-[rgba(255,255,255,0.08)] border border-transparent hover:border-white/10 transition-all group"
            >
              <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.05)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <tool.icon className={`w-4 h-4 ${tool.color}`} />
              </div>
              <span className="text-xs font-medium text-textSecondary group-hover:text-textPrimary transition-colors">{tool.name}</span>
            </Link>
          </motion.div>
        ))}
      </motion.section>
    </div>
  );
}
