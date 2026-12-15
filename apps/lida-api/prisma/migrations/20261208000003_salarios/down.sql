-- Apaga os salários: fora do local, pg_dump de rh_salarios antes.
DROP TABLE public.rh_salarios;
DROP FUNCTION public.rh_pode_ver_salario(uuid), public.rh_pode_gravar_salario(uuid);
