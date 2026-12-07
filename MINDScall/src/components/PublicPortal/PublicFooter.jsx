import React from 'react';
import { Box, Container, Typography, Divider, Stack, Link } from '@mui/material';
import mindsLogo from '../../assets/minds-logo.png';
import { PORTAL_COLORS } from './PublicPortalTheme';

const PublicFooter = ({ onNavigate }) => {
  return (
    <Box
      component="footer"
      sx={{
        bgcolor: PORTAL_COLORS.white,
        borderTop: `1px solid ${PORTAL_COLORS.border}`,
        pt: 5,
        pb: 4,
        mt: 'auto',
      }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.5fr 1fr' },
            gap: 4,
            alignItems: 'start',
          }}
        >
          <Box>
            <Box
              component="img"
              src={mindsLogo}
              alt="MINDS — Cube Highways Innovation Centre"
              sx={{ height: 42, width: 'auto', objectFit: 'contain', mb: 1.5, display: 'block' }}
            />
            <Typography
              sx={{
                fontSize: '0.86rem',
                color: PORTAL_COLORS.textSecondary,
                maxWidth: 480,
                lineHeight: 1.6,
              }}
            >
              Enterprise Innovation, Research &amp; Development Showcase of Cube Highways Innovation Centre. Advancing resilient, sustainable, and technology-driven highway infrastructure.
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, flexWrap: 'wrap', gap: 1.25, justifyContent: { md: 'flex-start' } }}>
            <Typography
              sx={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: PORTAL_COLORS.deepGreen,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                width: '100%',
                mb: 0.25,
              }}
            >
              Innovation Divisions
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={2.5}>
              {[
                { key: 'overview', label: 'Overview' },
                { key: 'ideas', label: 'Ideas & Innovations' },
                { key: 'projects', label: 'R&D Projects' },
                { key: 'presentations', label: 'MINDS Presentations' },
              ].map((link) => (
                <Link
                  key={link.key}
                  component="button"
                  onClick={() => onNavigate(link.key)}
                  underline="hover"
                  sx={{
                    fontSize: '0.84rem',
                    fontWeight: 500,
                    color: PORTAL_COLORS.textPrimary,
                    cursor: 'pointer',
                    '&:hover': { color: PORTAL_COLORS.green },
                  }}
                >
                  {link.label}
                </Link>
              ))}
            </Stack>
          </Box>
        </Box>

        <Divider sx={{ my: 3, borderColor: PORTAL_COLORS.border }} />

        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Typography sx={{ fontSize: '0.78rem', color: PORTAL_COLORS.textSecondary }}>
            &copy; {new Date().getFullYear()} Cube Highways Innovation Centre. All rights reserved.
          </Typography>
          <Typography sx={{ fontSize: '0.78rem', color: PORTAL_COLORS.deepGreen, fontWeight: 600 }}>
            MINDS Corporate Innovation Portal
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default PublicFooter;
