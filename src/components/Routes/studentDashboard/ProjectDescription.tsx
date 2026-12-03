import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Link } from 'react-router-dom';
import RichText from '@/components/common/RichText';
import { storedTextToHtml } from '@/lib/rich-text';
import { BaseProject } from '../../../types';

interface ProjectDescriptionProps {
  project: BaseProject;
  descriptionOpen: boolean;
  onClose: () => void;
}

const ProjectDescription: React.FC<ProjectDescriptionProps> = ({ project, descriptionOpen, onClose }) => {
  return (
    <Dialog open={descriptionOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{project?.name}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-foreground">
              <RichText text={storedTextToHtml(project?.description)} empty="Ei kuvausta." />
              {project?.materials && <RichText text={storedTextToHtml(project.materials)} />}
              <Link to={`/studentdashboard/projects/${project?.id}`} onClick={onClose} className="inline-block text-sm text-primary underline-offset-4 hover:underline">
                Avaa projektin sivu
              </Link>
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};

export default ProjectDescription;
