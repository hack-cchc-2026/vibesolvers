"""Valor diario de la UF (API pública mindicador.cl, que replica al Banco Central)."""
API = "https://mindicador.cl/api/uf"


class UF:
    def __init__(self, descargador):
        self.d = descargador
        self.anios = {}
        ultimo = descargador.json(API, vigente=True)["serie"][0]
        self.hoy, self.fecha_hoy = ultimo["valor"], ultimo["fecha"][:10]

    def en(self, fecha):
        """UF del día `fecha` (AAAA-MM-DD)."""
        a = fecha[:4]
        if a not in self.anios:
            vivo = a == self.fecha_hoy[:4]
            serie = self.d.json(f"{API}/{a}", vigente=vivo)["serie"]
            self.anios[a] = {x["fecha"][:10]: x["valor"] for x in serie}
        return self.anios[a][fecha]
