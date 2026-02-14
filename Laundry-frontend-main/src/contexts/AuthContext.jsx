/**
 * Authentication Context Provider
 * 
 * Manages user authentication state throughout the application.
 * Handles login, registration, and logout operations.
 * 
 * Role is automatically determined from the backend during login,
 * so no role selection is required from the user.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { registerUser, loginUser } from '../utils/api';

const AuthContext = createContext();

/**
 * AuthProvider component that wraps the application and provides authentication context.
 * 
 * Features:
 * - Persistent user session via localStorage
 * - Role-based authentication (determined from backend)
 * - Automatic session restoration on page reload
 * 
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.children - Child components
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  // Restore user session from localStorage on component mount
  useEffect(() => {
    const storedUser = localStorage.getItem('laundry-user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        console.log('User session restored from localStorage');
      } catch (e) {
        console.error('Error parsing stored user:', e);
        localStorage.removeItem('laundry-user');
      }
    }
  }, []);

  /**
   * Authenticates a user with email and password.
   * Role is automatically determined from the database by the backend.
   * 
   * @param {string} email - User's email address
   * @param {string} password - User's password
   * @returns {Promise<boolean>} True if login successful
   * @throws {Error} If login fails
   */
  const login = async (email, password) => {
    try {
      console.log('Attempting login for email:', email);
      const userData = await loginUser(email, password);
      setUser(userData);
      localStorage.setItem('laundry-user', JSON.stringify(userData));
      console.log('Login successful. User role:', userData.role);
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      const errorMessage = error.message || 'Login failed. Please check your credentials.';
      throw new Error(errorMessage);
    }
  };

  /**
   * Registers a new user in the system.
   * Creates a user account with the specified role (customer or shop-owner).
   * 
   * @param {Object} userData - User registration data
   * @param {string} userData.name - User's full name
   * @param {string} userData.email - User's email address
   * @param {string} userData.password - User's password
   * @param {string} userData.phone - User's phone number
   * @param {string} userData.city - User's city
   * @param {string} userData.address - User's address
   * @param {string} userData.role - User's role ('customer' or 'shop-owner')
   * @returns {Promise<boolean>} True if registration successful
   * @throws {Error} If registration fails
   */
  const register = async (userData) => {
    try {
      console.log('Attempting registration for email:', userData.email, 'with role:', userData.role);
      const newUser = await registerUser(userData);
      setUser(newUser);
      localStorage.setItem('laundry-user', JSON.stringify(newUser));
      console.log('Registration successful. User role:', newUser.role);
      return true;
    } catch (error) {
      console.error('Registration failed:', error);
      const errorMessage = error.message || 'Registration failed. Please try again.';
      throw new Error(errorMessage);
    }
  };

  /**
   * Logs out the current user and clears session data.
   */
  const logout = () => {
    console.log('User logged out');
    setUser(null);
    localStorage.removeItem('laundry-user');
  };

  /**
   * Updates the user object in state and localStorage.
   * Useful after profile edits or role changes.
   */
  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('laundry-user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      register,
      logout,
      updateUser,
      isAuthenticated: !!user
    }}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Custom hook to access authentication context.
 * 
 * @returns {Object} Authentication context with user, login, register, logout, and isAuthenticated
 * @throws {Error} If used outside AuthProvider
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
// update 35
