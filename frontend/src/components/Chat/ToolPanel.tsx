import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileSearch, Scan, ShieldCheck, Calculator, MapPin, FileCheck } from 'lucide-react';

interface Tool {
  icon: React.ReactNode;
  name: string;
  description: string;
  prompt: string;
  color: string;
}

const tools: Tool[] = [
  { icon: <FileSearch className="w-4 h-4" />, name: 'Document Analysis', description: 'Analyze uploaded documents', prompt: 'Please analyze this document for me.', color: 'bg-blue-500' },
  { icon: <Scan className="w-4 h-4" />, name: 'OCR Extraction', description: 'Extract text from images', prompt: 'Please extract text from this image.', color: 'bg-purple-500' },
  { icon: <ShieldCheck className="w-4 h-4" />, name: 'Compliance Checker', description: 'Check compliance requirements', prompt: 'What are the compliance requirements for this?', color: 'bg-green-500' },
  { icon: <Calculator className="w-4 h-4" />, name: 'Approval Predictor', description: 'Predict approval timeline', prompt: 'What is the approval timeline for this project?', color: 'bg-orange-500' },
  { icon: <FileCheck className="w-4 h-4" />, name: 'Land Eligibility', description: 'Check land eligibility', prompt: 'Am I eligible for land allotment?', color: 'bg-rose-500' },
  { icon: <MapPin className="w-4 h-4" />, name: 'Industrial Area Finder', description: 'Find industrial areas', prompt: 'Find industrial areas near me.', color: 'bg-cyan-500' },
];

interface ToolPanelProps {
  onToolSelect: (prompt: string) => void;
}

const ToolPanel: React.FC<ToolPanelProps> = ({ onToolSelect }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-gray-200">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-2 flex items-center justify-between text-sm text-gray-600 hover:bg-gray-50 transition-colors"
      >
        <span className="font-medium">🛠️ Available Tools</span>
        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      
      {isOpen && (
        <div className="p-3 grid grid-cols-2 gap-2">
          {tools.map((tool, index) => (
            <button
              key={index}
              onClick={() => onToolSelect(tool.prompt)}
              className="flex items-center gap-2 p-2 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left text-sm"
            >
              <div className={`w-6 h-6 rounded-md flex items-center justify-center text-white ${tool.color}`}>
                {tool.icon}
              </div>
              <div>
                <div className="font-medium text-gray-700">{tool.name}</div>
                <div className="text-xs text-gray-400">{tool.description}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ToolPanel;
