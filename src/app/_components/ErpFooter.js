import React from 'react';
import Image from 'next/image';

const ErpFooter = () => {
  return (
    <footer className="bg-gradient-to-r from-gray-800 via-gray-900 to-black text-white py-4 px-6">
      <div className="container mx-auto flex flex-col md:flex-row justify-between items-center">
        <div className="flex items-center gap-2 text-base md:text-lg text-gray-300 mb-2 md:mb-0">
          <img
            src="/asset/nexora1.jpeg"
            alt="Nexora ERP Logo"
            className="w-7 h-auto rounded"
          />
          <span className="font-semibold text-white">Nexora ERP</span>
        </div>
        <p className="text-base md:text-lg text-gray-300 flex items-center gap-2">
          &copy; {new Date().getFullYear()}{' '}
          <Image
            src="/company_logo.jpeg"
            alt="BadhonByte Logo"
            width={20}
            height={20}
            className="rounded inline-block"
          />
          <span className="font-semibold text-white">BadhonByte</span>. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default ErpFooter;
