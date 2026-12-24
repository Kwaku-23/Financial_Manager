import { Category } from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  // Expenses
  { id: 'cat_food', name: 'Food & Dining', type: 'expense', icon: 'restaurant-outline', color: '#D97706', isCustom: false },
  { id: 'cat_groceries', name: 'Groceries', type: 'expense', icon: 'cart-outline', color: '#059669', isCustom: false },
  { id: 'cat_transport', name: 'Transport', type: 'expense', icon: 'car-outline', color: '#0F766E', isCustom: false },
  { id: 'cat_housing', name: 'Rent & Housing', type: 'expense', icon: 'home-outline', color: '#064E3B', isCustom: false },
  { id: 'cat_utilities', name: 'Utilities & Bills', type: 'expense', icon: 'flash-outline', color: '#B45309', isCustom: false },
  { id: 'cat_health', name: 'Health', type: 'expense', icon: 'medkit-outline', color: '#BE123C', isCustom: false },
  { id: 'cat_data', name: 'Airtime & Data', type: 'expense', icon: 'wifi-outline', color: '#1D4ED8', isCustom: false },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', icon: 'bag-handle-outline', color: '#9A3412', isCustom: false },
  { id: 'cat_fun', name: 'Entertainment', type: 'expense', icon: 'film-outline', color: '#7C3AED', isCustom: false },
  { id: 'cat_education', name: 'Education', type: 'expense', icon: 'school-outline', color: '#0369A1', isCustom: false },
  { id: 'cat_family', name: 'Family Support', type: 'expense', icon: 'people-outline', color: '#B42318', isCustom: false },
  // Income
  { id: 'cat_salary', name: 'Salary', type: 'income', icon: 'briefcase-outline', color: '#047857', isCustom: false },
  { id: 'cat_freelance', name: 'Side Income', type: 'income', icon: 'laptop-outline', color: '#0F766E', isCustom: false },
  { id: 'cat_dividend', name: 'Dividends & Interest', type: 'income', icon: 'trending-up-outline', color: '#1D4ED8', isCustom: false },
  { id: 'cat_business_inc', name: 'Business Profit', type: 'income', icon: 'storefront-outline', color: '#065F46', isCustom: false },
  { id: 'cat_refund', name: 'Refund / Bonus', type: 'income', icon: 'sparkles-outline', color: '#D97706', isCustom: false },
  // Gift
  { id: 'cat_gift_given', name: 'Gift Given', type: 'gift', icon: 'gift-outline', color: '#9A3412', isCustom: false },
  { id: 'cat_gift_received', name: 'Gift Received', type: 'gift', icon: 'heart-outline', color: '#059669', isCustom: false },
  // Savings
  { id: 'cat_sav_emergency', name: 'Emergency Fund', type: 'savings', icon: 'shield-checkmark-outline', color: '#064E3B', isCustom: false },
  { id: 'cat_sav_home', name: 'House & Land Deposit', type: 'savings', icon: 'home-outline', color: '#B45309', isCustom: false },
  { id: 'cat_sav_edu', name: 'Education Savings', type: 'savings', icon: 'school-outline', color: '#0369A1', isCustom: false },
  { id: 'cat_sav_travel', name: 'Travel Fund', type: 'savings', icon: 'airplane-outline', color: '#0F766E', isCustom: false },
  { id: 'cat_sav_general', name: 'General Savings', type: 'savings', icon: 'wallet-outline', color: '#047857', isCustom: false },
  // Investments
  { id: 'cat_inv_tbill', name: 'Treasury Bills', type: 'investment', icon: 'document-text-outline', color: '#064E3B', isCustom: false },
  { id: 'cat_inv_stocks', name: 'Stocks & ETFs', type: 'investment', icon: 'trending-up-outline', color: '#1D4ED8', isCustom: false },
  { id: 'cat_inv_mutual', name: 'Mutual Funds', type: 'investment', icon: 'pie-chart-outline', color: '#0F766E', isCustom: false },
  { id: 'cat_inv_crypto', name: 'Crypto', type: 'investment', icon: 'logo-bitcoin', color: '#D97706', isCustom: false },
  { id: 'cat_inv_business', name: 'Business Equity', type: 'investment', icon: 'storefront-outline', color: '#065F46', isCustom: false },
  { id: 'cat_inv_land', name: 'Real Estate & Land', type: 'investment', icon: 'map-outline', color: '#9A3412', isCustom: false },
];
