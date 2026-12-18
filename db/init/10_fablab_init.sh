#!/bin/bash
# Hook d'initialisation de l'image gvenzl/oracle-free : exécuté UNE SEULE FOIS,
# à la création de la base (volume vide). Lance run_all.sh dans un sous-processus.
bash /opt/fablab/sql/run_all.sh
