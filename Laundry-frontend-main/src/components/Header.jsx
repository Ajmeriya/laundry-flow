import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Shirt, LogOut, Menu, X, Bell, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';

const Header = () => {
  const { user, logout, isAuthenticated } = useAuth();
  let notifications = [];
  let getUnreadCount = () => 0;
  let requestPermission = () => {};
  let markAsRead = () => {};
  
  try {
    const notificationHook = useNotifications();
    notifications = notificationHook.notifications || [];
    getUnreadCount = notificationHook.getUnreadCount || (() => 0);
    requestPermission = notificationHook.requestPermission || (() => {});
    markAsRead = notificationHook.markAsRead || (() => {});
  } catch (err) {
    // Notification context not available
  }
  
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    if (isAuthenticated && requestPermission) {
      requestPermission();
    }
  }, [isAuthenticated, requestPermission]);

  const unreadCount = getUnreadCount();

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const getDashboardLink = () => {
    if (!user) return '/';
    return user.role === 'customer' ? '/customer-dashboard' : '/shop-dashboard';
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="bg-white shadow-lg border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
            <div className="bg-gradient-to-r from-blue-600 to-teal-600 p-2 rounded-lg">
              <Shirt className="h-6 w-6 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
              LaundryFlow
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            <Link
              to="/"
              className={`font-medium transition-colors hover:text-blue-600 ${
                isActive('/') ? 'text-blue-600' : 'text-gray-600'
              }`}
            >
              Home
            </Link>

            {isAuthenticated ? (
              <>
                <Link
                  to={getDashboardLink()}
                  className={`font-medium transition-colors hover:text-blue-600 ${
                    isActive(getDashboardLink()) ? 'text-blue-600' : 'text-gray-600'
                  }`}
                >
                  Dashboard
                </Link>

                {user?.role === 'customer' && (
                  <>
                    <Link
                      to="/create-order"
                      className={`font-medium transition-colors hover:text-blue-600 ${
                        isActive('/create-order') ? 'text-blue-600' : 'text-gray-600'
                      }`}
                    >
                      New Order
                    </Link>
                    <Link
                      to="/track-order"
                      className={`font-medium transition-colors hover:text-blue-600 ${
                        isActive('/track-order') ? 'text-blue-600' : 'text-gray-600'
                      }`}
                    >
                      Track Order
                    </Link>
                  </>
                )}

                {user?.role === 'shop-owner' && (
                  <>
                    <Link
                      to="/management"
                      className={`font-medium transition-colors hover:text-blue-600 ${
                        isActive('/management') ? 'text-blue-600' : 'text-gray-600'
                      }`}
                    >
                      Management
                    </Link>
                    <Link
                      to="/shop-management"
                      className={`font-medium transition-colors hover:text-blue-600 ${
                        isActive('/shop-management') ? 'text-blue-600' : 'text-gray-600'
                      }`}
                    >
                      Edit Shop Details
                    </Link>
                    <Link
                      to="/manage-customers"
                      className={`font-medium transition-colors hover:text-blue-600 ${
                        isActive('/manage-customers') ? 'text-blue-600' : 'text-gray-600'
                      }`}
                    >
                      Customers
                    </Link>
                  </>
                )}

                <div className="flex items-center space-x-4">
                  {user?.role === 'customer' && (
                    <>
                      <div className="relative">
                        <button
                          onClick={() => setShowNotifications(!showNotifications)}
                          className="relative p-2 text-gray-600 hover:text-blue-600 transition-colors"
                        >
                          <Bell className="h-5 w-5" />
                          {unreadCount > 0 && (
                            <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                              {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                          )}
                        </button>
                        {showNotifications && (
                          <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-50 max-h-96 overflow-y-auto">
                            <div className="p-4 border-b border-gray-200">
                              <h3 className="font-semibold text-gray-900">Notifications</h3>
                            </div>
                            <div className="divide-y divide-gray-200">
                              {notifications.length > 0 ? (
                                notifications.slice(0, 5).map(notif => (
                                  <div
                                    key={notif.id}
                                    className={`p-4 hover:bg-gray-50 cursor-pointer ${!notif.read ? 'bg-blue-50' : ''}`}
                                    onClick={() => {
                                      markAsRead(notif.id);
                                      if (notif.orderId) {
                                        navigate('/track-order');
                                        setShowNotifications(false);
                                      }
                                    }}
                                  >
                                    <div className="font-medium text-sm text-gray-900">{notif.title}</div>
                                    <div className="text-xs text-gray-600 mt-1">{notif.message}</div>
                                  </div>
                                ))
                              ) : (
                                <div className="p-4 text-center text-gray-500 text-sm">No notifications</div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      <Link
                        to="/profile"
                        className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <User className="h-5 w-5 text-gray-600" />
                        <span className="text-sm font-medium text-gray-700">{user?.name}</span>
                      </Link>
                    </>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-1 px-3 py-2 text-sm font-medium text-gray-600 hover:text-red-600 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center space-x-4">
                <Link
                  to="/login"
                  className="font-medium text-gray-600 hover:text-blue-600 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="bg-gradient-to-r from-blue-600 to-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-700 hover:to-teal-700 transition-all transform hover:scale-105"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-gray-600 hover:text-gray-900 transition-colors"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-gray-100">
            <div className="flex flex-col space-y-4">
              <Link
                to="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`font-medium transition-colors hover:text-blue-600 ${
                  isActive('/') ? 'text-blue-600' : 'text-gray-600'
                }`}
              >
                Home
              </Link>

              {isAuthenticated ? (
                <>
                  <Link
                    to={getDashboardLink()}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`font-medium transition-colors hover:text-blue-600 ${
                      isActive(getDashboardLink()) ? 'text-blue-600' : 'text-gray-600'
                    }`}
                  >
                    Dashboard
                  </Link>

                  {user?.role === 'customer' && (
                    <>
                      <Link
                        to="/create-order"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`font-medium transition-colors hover:text-blue-600 ${
                          isActive('/create-order') ? 'text-blue-600' : 'text-gray-600'
                        }`}
                      >
                        New Order
                      </Link>
                      <Link
                        to="/track-order"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`font-medium transition-colors hover:text-blue-600 ${
                          isActive('/track-order') ? 'text-blue-600' : 'text-gray-600'
                        }`}
                      >
                        Track Order
                      </Link>
                    </>
                  )}

                  {user?.role === 'shop-owner' && (
                    <>
                      <Link
                        to="/management"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`font-medium transition-colors hover:text-blue-600 ${
                          isActive('/management') ? 'text-blue-600' : 'text-gray-600'
                        }`}
                      >
                        Management
                      </Link>
                      <Link
                        to="/shop-management"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`font-medium transition-colors hover:text-blue-600 ${
                          isActive('/shop-management') ? 'text-blue-600' : 'text-gray-600'
                        }`}
                      >
                        Edit Shop Details
                      </Link>
                      <Link
                        to="/manage-customers"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`font-medium transition-colors hover:text-blue-600 ${
                          isActive('/manage-customers') ? 'text-blue-600' : 'text-gray-600'
                        }`}
                      >
                        Customers
                      </Link>
                    </>
                  )}

                  <div className="pt-4 border-t border-gray-100">
                    {user?.role === 'customer' && (
                      <Link
                        to="/profile"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors mb-3"
                      >
                        <User className="h-4 w-4 text-gray-600" />
                        <span className="text-sm font-medium text-gray-700">{user?.name}</span>
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-red-600 transition-colors px-3 py-2"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col space-y-4 pt-4 border-t border-gray-100">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="font-medium text-gray-600 hover:text-blue-600 transition-colors"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="bg-gradient-to-r from-blue-600 to-teal-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-700 hover:to-teal-700 transition-all text-center"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
// update 24
