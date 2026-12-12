
import React from 'react';

interface ThreeDCardProps {
  onClick: () => void;
}

export const ThreeDCard: React.FC<ThreeDCardProps> = ({ onClick }) => {
  return (
    <div 
      className="perspective-1000 w-72 h-96 cursor-pointer group"
      onClick={onClick}
    >
      <div className="relative w-full h-full transition-transform duration-500 preserve-3d group-hover:rotate-y-180 animate-float shadow-2xl rounded-2xl">
        {/* Front */}
        <div className="absolute inset-0 backface-hidden flex flex-col items-center justify-center bg-gradient-to-br from-orange-500 to-orange-700 rounded-2xl p-6 text-white text-center border-4 border-white/20">
          <div className="mb-4 p-4 bg-white/10 rounded-full">
            <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A10.003 10.003 0 0012 20c4.083 0 7.643-2.457 9.274-5.991M13.74 3.94c.89-.513 1.86-.87 2.89-1.071m.51 5.859a10.003 10.003 0 01-3.4 5.961m.72-8.822a9.954 9.954 0 01-1.293 3.028m1.106-4.423a9.936 9.936 0 00-1.66 1.763" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-2">Orasoft Portal</h2>
          <p className="text-sm opacity-90">Enter to manage your academic journey with the next-gen attendance system.</p>
        </div>
        
        {/* Back */}
        <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col items-center justify-center bg-white rounded-2xl p-6 text-blue-900 border-4 border-blue-600">
          <h3 className="text-xl font-bold mb-4">Ready to Start?</h3>
          <p className="text-sm text-center mb-6 text-gray-600">Click to Sign In or Register to access your personalized campus dashboard.</p>
          <button className="px-6 py-2 bg-orange-500 text-white rounded-full font-semibold hover:bg-orange-600 transition-colors shadow-lg shadow-orange-100">
            Get Started
          </button>
        </div>
      </div>
    </div>
  );
};
