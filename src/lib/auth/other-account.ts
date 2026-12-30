/** Page de connexion ouverte pour ajouter un compte, sans fermer celui en cours. */
export const OTHER_ACCOUNT_SIGN_IN_URL = "/signin?autre-compte=1";

export function isOtherAccountSignIn(location: {
  pathname: string;
  search: string;
}): boolean {
  return (
    location.pathname === "/signin" &&
    new URLSearchParams(location.search).has("autre-compte")
  );
}
