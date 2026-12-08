import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function NavBar() {
  const { token, role, customer, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isLogin = pathname === "/";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={token ? "/book" : "/"} className="brand" aria-label="SwiftParcel home">
          <span className="brand-mark" aria-hidden="true">
            SP
          </span>
          <span>
            <span className="brand-name">SwiftParcel</span>
            <span className="brand-tagline">Your Parcel. Our Priority.</span>
          </span>
        </Link>

        {token && !isLogin && (
          <nav className="nav-links" aria-label="Primary">
            <NavLink to="/book">Book Parcel</NavLink>
            <NavLink to="/my-parcels">My Parcels</NavLink>
            {role === "agent" && <NavLink to="/agent">Agent Panel</NavLink>}
          </nav>
        )}

        <div className="nav-actions">
          {token ? (
            <>
              <span className="nav-user">
                {customer?.name}
                <small>{role}</small>
              </span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <span className="nav-secure">Secure courier access</span>
          )}
        </div>
      </div>
    </header>
  );
}
