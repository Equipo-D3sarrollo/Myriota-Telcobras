import * as SecureStore from 'expo-secure-store';

const KEY = 'myriota_token';

/** Solo se usa en nativo; en web la sesión vive en la cookie httpOnly y no se guarda nada en el navegador. */
export const tokenStore = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (token: string) => SecureStore.setItemAsync(KEY, token),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
