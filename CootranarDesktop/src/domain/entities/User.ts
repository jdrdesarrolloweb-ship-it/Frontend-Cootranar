export type UserRole =
  | 'ADMINISTRADOR'
  | 'TAQUILLERO'
  | 'EMPLEADO_ENCOMIENDAS'
  | 'ALMACENISTA'
  | 'CONTADOR'
  | 'AUXILIAR_CONTABLE'
  | 'TESORERA'
  | 'TESORERIA'
  | 'REVISOR_FISCAL'
  | 'AUXILIAR_ADMINISTRATIVA'
  | 'GESTION_HUMANA'
  | 'OPERADOR'
  | 'AUDITOR';

export interface User {
  idusuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  nombrerol: string;
  activo: boolean;
  fotoperfil?: string | null;
  roles?: string[];
  rolActivo?: string;
}
