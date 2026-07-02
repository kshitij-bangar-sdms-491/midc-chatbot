import React from 'react';
import { motion } from 'framer-motion';
import { 
  Building2, FileCheck, Scale, BarChart3, 
  DollarSign, MapPin, Search, Phone 
} from 'lucide-react';

interface QuickAction {
  icon: React.ReactNode;
  label: string;
  prompt: string;
  color: string;
}

const quickActions: QuickAction[] = [
  { icon: <Building2 className="w-5 h-5" />, label: 'Apply for Plot', prompt: 'How do I apply for a plot in MIDC?', color: 'from-blue-500 to-blue-600' },
  { icon: <FileCheck className="w-5 h-5" />, label: 'Document Checklist', prompt: 'What documents are required for land allotment?', color: 'from-emerald-500 to-emerald-600' },
  { icon: <Scale className="w-5 h-5" />, label: 'MIDC Rules', prompt: 'What are the latest MIDC rules and regulations?', color: 'from-purple-500 to-purple-600' },
  { icon: <BarChart3 className="w-5 h-5" />, label: 'Project Eligibility', prompt: 'Am I eligible for MIDC land allotment?', color: 'from-orange-500 to-orange-600' },
  { icon: <DollarSign className="w-5 h-5" />, label: 'Incentives', prompt: 'What incentives does MIDC offer for new industries?', color: 'from-green-500 to-green-600' },
  { icon: <MapPin className="w-5 h-5" />, label: 'Industrial Zones', prompt: 'Where are the MIDC industrial zones located?', color: 'from-rose-500 to-rose-600' },
  { icon: <Search className="w-5 h-5" />, label: 'Find Industrial Area', prompt: 'How can I find a suitable MIDC industrial area?', color: 'from-cyan-500 to-cyan-600' },
  { icon: <Phone className="w-5 h-5" />, label: 'Contact MIDC', prompt: 'How can I contact MIDC authorities?', color: 'from-indigo-500 to-indigo-600' },
];

const QuickActions: React.FC<{ onAction: (prompt: string) => void }> = ({ onAction }) => {
  return (
    <div className="grid grid-cols-2 gap-3 w-full max-w-md">
      {quickActions.map((action, index) => (
        <motion.button
          key={index}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
          whileHover={{ scale: 1.02 }}
          onClick={() => onAction(action.prompt)}
          className={`flex items-center gap-2 p-3 bg-white rounded-xl border border-gray-200 hover:border-[#005BAC] transition-all duration-200 shadow-sm hover:shadow-md text-left`}
        >
          <div className={`p-2 rounded-lg bg-gradient-to-r ${action.color} text-white`}>
            {action.icon}
          </div>
          <span className="text-sm font-medium text-gray-700">{action.label}</span>
        </motion.button>
      ))}
    </div>
  );
};

export default QuickActions;
