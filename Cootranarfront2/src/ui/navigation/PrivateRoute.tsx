import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '../../shared/constants';
import { getAuthUser, getAuthToken, isTokenExpired, clearAuthStorage } from '../../shared/utils/authUtils';
import { usePermisos } from '../context/PermisosContext';

interface PrivateRouteProps {
  allowedRoles?: string[];
}

export const PrivateRoute = ({ allowedRoles }: PrivateRouteProps) => {
  const location = useLocation();
  const { personalizado, tieneAccesoRuta, obtenerRutasEfectivas } = usePermisos();
  const user = getAuthUser();
  const token = getAuthToken();

  const isInvalidSession = !user || !token || isTokenExpired(token);

  if (isInvalidSession) {
    clearAuthStorage();
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  const rol = String(user.nombrerol || '').toUpperCase();
  const alias = rol === 'EMPLEADO_ENCOMIENDAS' ? 'ENCOMIENDAS' : rol;
  const esPersonalizado = Boolean(personalizado[rol] || personalizado[alias]);

  // Si el rol tiene permisos personalizados en BD, manda la matriz dinámica; si no, usa allowedRoles por defecto
  const permitido = esPersonalizado
    ? tieneAccesoRuta(location.pathname, rol)
    : (!allowedRoles || allowedRoles.includes(rol));

  if (!permitido) {
    const rutasDisponibles = obtenerRutasEfectivas(rol);
    let defaultRoute: string = rutasDisponibles[0] || ROUTES.PERFIL;

    if (!esPersonalizado) {
      if (rol === 'TAQUILLERO') defaultRoute = ROUTES.TAQUILLA;
      else if (rol === 'EMPLEADO_ENCOMIENDAS' || rol === 'ENCOMIENDAS') defaultRoute = ROUTES.ENCOMIENDAS;
      else if (rol === 'ALMACENISTA') defaultRoute = ROUTES.ALMACEN;
      else if (rol === 'CONTADOR' || rol === 'AUXILIAR_CONTABLE' || rol === 'REVISOR_FISCAL') defaultRoute = ROUTES.CONT;
      else if (rol === 'TESORERA' || rol === 'TESORERIA') defaultRoute = ROUTES.CONT_TESORERIA;
      else if (rol === 'GESTION_HUMANA') defaultRoute = ROUTES.GH;
      else if (rol === 'AUDITOR') defaultRoute = ROUTES.AUDITORIA;
      else if (rol === 'AUXILIAR_ADMINISTRATIVA') defaultRoute = ROUTES.DASHBOARD;
      else if (rol === 'ADMINISTRADOR') defaultRoute = ROUTES.DASHBOARD;
    }

    if (defaultRoute === location.pathname) {
      return <Navigate to={ROUTES.PERFIL} replace />;
    }
    return <Navigate to={defaultRoute} replace />;
  }

  return <Outlet />;
};
