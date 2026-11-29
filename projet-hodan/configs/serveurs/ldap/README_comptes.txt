Comptes de démonstration (À CHANGER hors maquette)
etu1/etu2/etu3 : Etu1-Hodan! / Etu2-Hodan! / Etu3-Hodan!      (GRP_ETU)
prof1          : Prof1-Hodan!   + TOTP secret 7PIWHGGAN5DWD6UR          (GRP_ENS, MFA)
adm1           : Adm1-Hodan!                                   (GRP_ADM)
itadmin        : ItAdmin-Hodan! + TOTP secret MSPLRA6FOAQMLR3Y          (GRP_ADMIN_FW, MFA)
Comptes de service : cn=fortigate (ChangeMe-LdapBind!), cn=radius (ChangeMe-RadiusBind!), cn=moodle
MFA : saisir dans le champ mot de passe  <motdepasse><code à 6 chiffres>
      ex. Prof1-Hodan!482913  (code lu dans FreeOTP / Google Authenticator,
      secret à enrôler :  qrencode -t ansiutf8 "otpauth://totp/Hodan:prof1?secret=7PIWHGGAN5DWD6UR&issuer=Hodan")
