import React from 'react';
import { X, Search, Clock, Calendar, Plus } from 'lucide-react';

interface SidebarProps {
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onClose }) => {
  const recentChats = [
    { id: 1, title: 'MIDC Land Allotment', date: 'Today' },
    { id: 2, title: 'Food Processing Unit', date: 'Today' },
    { id: 3, title: 'Document Checklist', date: 'Yesterday' },
    { id: 4, title: 'Industrial Zones Pune', date: 'Yesterday' },
    { id: 5, title: 'Subsidy Information', date: 'Last Week' },
  ];

  return (
    <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col h-full">
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-semibold text-gray-700">Recent Chats</h3>
        <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-lg transition-colors">
          <X className="w-4 h-4 text-gray-500" />
        </button>
      </div>
      
      <div className="p-3">
        <div className="relative">
          <input
            type="text"
            placeholder="Search chats..."
            className="w-full px-3 py-2 pl-8 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#005BAC]"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-2.5" />
        </div>
      </div>

      <button className="mx-3 mb-3 p-2 bg-[#005BAC] text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#004a8f] transition-colors">
        <Plus className="w-4 h-4" />
        New Chat
      </button>

      <div className="flex-1 overflow-y-auto px-3">
        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Today</div>
        {recentChats.filter(c => c.date === 'Today').map(chat => (
          <div key={chat.id} className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors mb-1">
            <div className="text-sm text-gray-700">{chat.title}</div>
            <div className="text-xs text-gray-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>2 hours ago</span>
            </div>
          </div>
        ))}
        
        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-4">Yesterday</div>
        {recentChats.filter(c => c.date === 'Yesterday').map(chat => (
          <div key={chat.id} className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors mb-1">
            <div className="text-sm text-gray-700">{chat.title}</div>
            <div className="text-xs text-gray-400 flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>Yesterday</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Sidebar;
