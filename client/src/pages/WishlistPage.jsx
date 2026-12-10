import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { products, wishlist } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 min-h-[68vh]">
      <div className="mb-8">
        <p className="eyebrow mb-2">PERSONAL ARCHIVE</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
          Saved scents ({savedProducts.length})
        </h1>
      </div>

      {savedProducts.length === 0 ? (
        <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-12 text-center">
          <Heart className="w-10 h-10 text-[#E8412C] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#1E261B]">No saved scents yet</h2>
          <p className="text-sm text-[#53604E] mt-1.5 max-w-md mx-auto">
            Tap the heart icon on any perfume, attar, or car freshener to save it for later.
          </p>
          <Link
            to="/#shop"
            className="mt-6 inline-block px-7 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold hover:bg-[#E8412C] transition-colors"
          >
            Explore collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}
